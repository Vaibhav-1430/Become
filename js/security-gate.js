/**
 * FORGE — Device Fingerprint + PIN Security Gate (Client Module)
 * Uses official @fingerprintjs/fingerprintjs v5 UMD bundle (FingerprintJS.load / fp.get / result.visitorId).
 *
 * Security design:
 *   - NEVER stores, embeds, or logs the access PIN anywhere in client code.
 *   - NEVER treats localStorage as a trusted auth source.
 *   - Delegates PIN comparison, rate limiting, trusted-device storage, and signed
 *     HttpOnly cookie issuance strictly to /api/security/* (Netlify Function).
 *   - Gracefully handles FingerprintJS failures (ad blockers, privacy restrictions, incognito)
 *     so legitimate users are never permanently locked out.
 */

const ForgeSecurityGate = {
    API_BASE: '/api/security',
    UI_STATES: {
        VERIFYING: 'VERIFYING',
        TRUSTED: 'TRUSTED',
        PIN_REQUIRED: 'PIN_REQUIRED',
        INCORRECT_PIN: 'INCORRECT_PIN',
        LOCKED_OUT: 'LOCKED_OUT',
        FINGERPRINT_UNAVAILABLE: 'FINGERPRINT_UNAVAILABLE',
        GRANTED: 'GRANTED'
    },

    state: 'VERIFYING',
    mode: 'global', // 'global' | 'comeback'
    visitorId: null,
    fingerprintStatus: 'pending', // 'pending' | 'ready' | 'unavailable'
    isGloballyUnlocked: false,
    isComebackUnlocked: false,
    comebackExpiresAt: null,
    sessionExpiresAt: null,
    showPin: false,
    _submitting: false,
    _lockoutTimer: null,
    _lockedUntilMs: 0,
    _pendingUnlockResolver: null,
    _expiryCheckTimer: null,
    _fpPromise: null,
    _lastErrorMessage: '',
    _lastServiceError: false,

    // -------------------------------------------------------------------------
    // Official FingerprintJS Initialization (with resilient error handling)
    // -------------------------------------------------------------------------
    async getVisitorId(forceRefresh = false) {
        if (this.visitorId && !forceRefresh) return this.visitorId;
        if (this._fpPromise && !forceRefresh) return this._fpPromise;

        this._fpPromise = (async () => {
            try {
                if (typeof FingerprintJS === 'undefined' || typeof FingerprintJS.load !== 'function') {
                    this.fingerprintStatus = 'unavailable';
                    return null;
                }
                const fp = await Promise.race([
                    FingerprintJS.load(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Fingerprint timeout')), 5000))
                ]);
                const result = await Promise.race([
                    fp.get(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Fingerprint read timeout')), 5000))
                ]);
                if (result && typeof result.visitorId === 'string' && result.visitorId.length >= 8) {
                    this.visitorId = result.visitorId;
                    this.fingerprintStatus = 'ready';
                    return this.visitorId;
                }
                this.fingerprintStatus = 'unavailable';
                return null;
            } catch (err) {
                console.warn('[ForgeSecurityGate] FingerprintJS unavailable:', err?.message || err);
                this.fingerprintStatus = 'unavailable';
                this.visitorId = null;
                return null;
            } finally {
                this._fpPromise = null;
            }
        })();

        return this._fpPromise;
    },

    getFriendlyDeviceLabel() {
        const ua = navigator.userAgent || '';
        let browser = 'Browser';
        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/OPR\//i.test(ua)) browser = 'Opera';
        else if (/Chrome\//i.test(ua)) browser = 'Chrome';
        else if (/Firefox\//i.test(ua)) browser = 'Firefox';
        else if (/Safari\//i.test(ua)) browser = 'Safari';

        let os = 'Unknown OS';
        if (/Windows/i.test(ua)) os = 'Windows';
        else if (/Android/i.test(ua)) os = 'Android';
        else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
        else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
        else if (/Linux/i.test(ua)) os = 'Linux';
        return `${browser} on ${os}`;
    },

    async _getSupabaseAccessToken() {
        try {
            if (typeof SupabaseService !== 'undefined' && SupabaseService.client?.auth) {
                const { data } = await SupabaseService.client.auth.getSession();
                return data?.session?.access_token || '';
            }
        } catch {
            // Non-blocking
        }
        return '';
    },

    async _apiRequest(action, options = {}) {
        const method = options.method || 'GET';
        const token = await this._getSupabaseAccessToken();
        const headers = {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            ...(this.visitorId ? { 'X-Forge-Visitor-Id': this.visitorId } : {})
        };
        const fetchOpts = {
            method,
            headers,
            credentials: 'include',
            cache: 'no-store'
        };
        if (method !== 'GET') {
            fetchOpts.body = JSON.stringify({ action, ...(options.body || {}) });
        }
        const url = `${this.API_BASE}/${action}${options.query || ''}`;
        const res = await fetch(url, fetchOpts);
        let data = {};
        try {
            data = await res.json();
        } catch {
            data = {};
        }
        return { ok: res.ok, status: res.status, data };
    },

    // -------------------------------------------------------------------------
    // Global Gate Entry Point (runs on FORGE startup / reload)
    // -------------------------------------------------------------------------
    async initGlobalGate() {
        this.mode = 'global';
        this.ensureOverlayMounted();
        this.setVisualLocked(true);
        this.setState(this.UI_STATES.VERIFYING, 'Initializing device verification...');

        // Start FingerprintJS immediately
        await this.getVisitorId();

        return new Promise((resolve) => {
            this._pendingUnlockResolver = resolve;
            this.checkServerStatus('global');
        });
    },

    async checkServerStatus(mode = 'global') {
        this.mode = mode;
        this._lastServiceError = false;
        this.setState(this.UI_STATES.VERIFYING, this.fingerprintStatus === 'unavailable'
            ? 'Fingerprint unavailable — checking session...'
            : 'Verifying trusted device...');

        try {
            const action = mode === 'comeback' ? 'verify-session' : 'status';
            const res = mode === 'comeback'
                ? await this._apiRequest(action, {
                    method: 'POST',
                    body: { scope: 'comeback', visitorId: this.visitorId || '' }
                })
                : await this._apiRequest(action, {
                    method: 'GET',
                    query: this.visitorId ? `?visitorId=${encodeURIComponent(this.visitorId)}` : ''
                });

            const d = res.data || {};
            this.isGloballyUnlocked = Boolean(d.unlocked);
            this.isComebackUnlocked = Boolean(d.comebackUnlocked);
            this.sessionExpiresAt = d.sessionExpiresAt || null;
            this.comebackExpiresAt = d.comebackExpiresAt || null;

            if (d.lockedOut && d.lockedUntil) {
                this.startLockoutCountdown(new Date(d.lockedUntil).getTime());
                return false;
            }

            if (d.pinConfigured === false) {
                this._lastErrorMessage = 'Security PIN is not configured on the server (set FORGE_ACCESS_PIN in Netlify env vars).';
                this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
                return false;
            }

            const allowed = mode === 'comeback' ? Boolean(d.unlocked && d.comebackUnlocked) : Boolean(d.unlocked);
            if (allowed) {
                this.grantAccess(mode);
                return true;
            }

            // Determine helpful state message without locking out legitimate users
            if (d.fingerprintMismatch) {
                this._lastErrorMessage = 'Device fingerprint changed. Enter your 4-digit PIN to re-verify this browser.';
                this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
            } else if (d.reason === 'DEVICE_REVOKED') {
                this._lastErrorMessage = 'This device was revoked. Enter your 4-digit PIN to re-enroll.';
                this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
            } else if (d.reason === 'COMEBACK_PIN_REQUIRED') {
                this._lastErrorMessage = 'Elevated verification required to access COMEBACK.';
                this.setState(d.trustedDevice ? this.UI_STATES.TRUSTED : this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
            } else if (this.fingerprintStatus === 'unavailable') {
                this._lastErrorMessage = 'Device fingerprinting is restricted in this browser. Enter your 4-digit PIN to continue.';
                this.setState(this.UI_STATES.FINGERPRINT_UNAVAILABLE, this._lastErrorMessage);
            } else if (d.trustedDevice && d.reason === 'SESSION_EXPIRED') {
                this._lastErrorMessage = 'Trusted device recognized. Session expired — enter PIN to unlock.';
                this.setState(this.UI_STATES.TRUSTED, this._lastErrorMessage);
            } else {
                this._lastErrorMessage = d.supabaseUnavailable
                    ? 'Cloud device verification temporarily unavailable. Enter your PIN to unlock locally.'
                    : 'Enter your 4-digit FORGE PIN to verify this device.';
                this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
            }
            return false;
        } catch (err) {
            console.warn('[ForgeSecurityGate] Security endpoint unreachable:', err?.message || err);
            this._lastServiceError = true;
            this._lastErrorMessage = 'Security verification service is unreachable. Please check your connection or server status and retry.';
            this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
            return false;
        }
    },

    // -------------------------------------------------------------------------
    // COMEBACK Elevated Gate (does NOT destroy COMEBACK state or progress)
    // -------------------------------------------------------------------------
    async ensureComebackAccess() {
        this.ensureOverlayMounted();
        await this.getVisitorId();

        // Always validate with server — never trust client-side flags or localStorage alone
        const valid = await this.checkServerStatus('comeback');
        if (valid) {
            return true;
        }

        // Keep COMEBACK hidden behind overlay without clearing Store/ComebackEngine state
        this.setVisualLocked(true, 'comeback');
        return new Promise((resolve) => {
            this._pendingUnlockResolver = resolve;
        });
    },

    // -------------------------------------------------------------------------
    // PIN Submission & Server-Side Verification
    // -------------------------------------------------------------------------
    async submitPin() {
        if (this._submitting) return;
        const input = document.getElementById('forgeSecPinInput');
        if (!input) return;

        const raw = String(input.value || '').trim();
        if (!raw) {
            this._lastErrorMessage = 'Please enter your 4-digit PIN.';
            this.setState(this.UI_STATES.INCORRECT_PIN, this._lastErrorMessage);
            input.focus();
            return;
        }
        if (!/^\d{4}$/.test(raw)) {
            this._lastErrorMessage = 'PIN must be exactly 4 numeric digits.';
            this.setState(this.UI_STATES.INCORRECT_PIN, this._lastErrorMessage);
            input.focus();
            return;
        }

        this._submitting = true;
        this._setUnlockBtnLoading(true);
        this.setState(this.UI_STATES.VERIFYING, 'Verifying PIN & device...');

        try {
            // Ensure fingerprint attempt completed
            if (this.fingerprintStatus === 'pending') {
                await this.getVisitorId();
            }

            const res = await this._apiRequest('verify-pin', {
                method: 'POST',
                body: {
                    pin: raw,
                    scope: this.mode,
                    visitorId: this.visitorId || '',
                    deviceLabel: this.getFriendlyDeviceLabel()
                }
            });

            const d = res.data || {};
            if (res.ok && d.verified) {
                input.value = '';
                this.isGloballyUnlocked = true;
                this.isComebackUnlocked = true;
                this.sessionExpiresAt = d.sessionExpiresAt || null;
                this.comebackExpiresAt = d.comebackExpiresAt || null;
                this._lastErrorMessage = '';
                this.grantAccess(this.mode);
                if (typeof showToast === 'function') {
                    showToast(
                        this.mode === 'comeback' ? 'COMEBACK unlocked for 30 minutes.' : 'FORGE unlocked — device verified.',
                        'success'
                    );
                }
                return;
            }

            input.value = '';
            input.focus();

            if (res.status === 429 || d.reason === 'LOCKED_OUT') {
                const lockedUntilMs = d.lockedUntil
                    ? new Date(d.lockedUntil).getTime()
                    : (Date.now() + (Number(d.retryAfterSeconds || 900) * 1000));
                this.startLockoutCountdown(lockedUntilMs);
                return;
            }

            if (d.reason === 'INCORRECT_PIN' || d.reason === 'INVALID_PIN_FORMAT' || res.status === 401 || res.status === 400) {
                this._lastErrorMessage = d.message || 'Incorrect PIN. Please try again.';
                this.setState(this.UI_STATES.INCORRECT_PIN, this._lastErrorMessage);
                return;
            }

            // Never misreport server/routing errors as "Incorrect PIN"
            this._lastServiceError = true;
            this._lastErrorMessage = d.message || `Security verification error (HTTP ${res.status}). Please retry.`;
            this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
        } catch (err) {
            console.warn('[ForgeSecurityGate] PIN verification request failed:', err?.message || err);
            this._lastServiceError = true;
            this._lastErrorMessage = 'Unable to reach security server. Check connection and try again.';
            this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
        } finally {
            this._submitting = false;
            this._setUnlockBtnLoading(false);
        }
    },

    grantAccess(mode) {
        this._clearLockoutTimer();
        this.setState(this.UI_STATES.GRANTED, 'Access granted.');
        this._startExpiryWatcher();

        setTimeout(() => {
            this.setVisualLocked(false, mode);
            if (typeof this._pendingUnlockResolver === 'function') {
                const resolver = this._pendingUnlockResolver;
                this._pendingUnlockResolver = null;
                resolver(true);
            }
        }, 280);
    },

    // -------------------------------------------------------------------------
    // Lock & Session Expiration Management
    // -------------------------------------------------------------------------
    async lock(manual = true) {
        this._clearExpiryWatcher();
        this.isGloballyUnlocked = false;
        this.isComebackUnlocked = false;
        this.sessionExpiresAt = null;
        this.comebackExpiresAt = null;

        try {
            await this._apiRequest('lock', { method: 'POST', body: {} });
        } catch {
            // Still lock the UI locally even if network is offline
        }

        this.mode = 'global';
        this.ensureOverlayMounted();
        this.setVisualLocked(true, 'global');
        this._lastErrorMessage = manual ? 'FORGE locked. Enter your 4-digit PIN to resume.' : 'Session expired. Enter your 4-digit PIN to continue.';
        this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
        const input = document.getElementById('forgeSecPinInput');
        if (input) {
            input.value = '';
            setTimeout(() => input.focus(), 100);
        }
    },

    cancelComebackGate() {
        if (typeof this._pendingUnlockResolver === 'function') {
            const resolver = this._pendingUnlockResolver;
            this._pendingUnlockResolver = null;
            resolver(false);
        }
        this.setVisualLocked(false, 'comeback');
        if (typeof App !== 'undefined' && App.activeView === 'comeback') {
            App.switchView('today');
        }
    },

    _startExpiryWatcher() {
        this._clearExpiryWatcher();
        this._expiryCheckTimer = setInterval(() => {
            const now = Date.now();
            if (this.sessionExpiresAt && now >= new Date(this.sessionExpiresAt).getTime()) {
                this.lock(false);
                return;
            }
            if (
                typeof App !== 'undefined' &&
                App.activeView === 'comeback' &&
                this.comebackExpiresAt &&
                now >= new Date(this.comebackExpiresAt).getTime()
            ) {
                this.isComebackUnlocked = false;
                this.ensureComebackAccess();
            }
        }, 30000);
    },

    _clearExpiryWatcher() {
        if (this._expiryCheckTimer) {
            clearInterval(this._expiryCheckTimer);
            this._expiryCheckTimer = null;
        }
    },

    startLockoutCountdown(lockedUntilMs) {
        this._clearLockoutTimer();
        this._lockedUntilMs = lockedUntilMs;
        const tick = () => {
            const remSec = Math.max(0, Math.ceil((this._lockedUntilMs - Date.now()) / 1000));
            if (remSec <= 0) {
                this._clearLockoutTimer();
                this._lastErrorMessage = 'Lockout expired. Enter your 4-digit PIN to continue.';
                this.setState(this.UI_STATES.PIN_REQUIRED, this._lastErrorMessage);
                return;
            }
            const mins = Math.floor(remSec / 60);
            const secs = remSec % 60;
            this.setState(
                this.UI_STATES.LOCKED_OUT,
                `Too many failed attempts. Try again in ${mins}:${String(secs).padStart(2, '0')}.`
            );
        };
        tick();
        this._lockoutTimer = setInterval(tick, 1000);
    },

    _clearLockoutTimer() {
        if (this._lockoutTimer) {
            clearInterval(this._lockoutTimer);
            this._lockoutTimer = null;
        }
    },

    // -------------------------------------------------------------------------
    // Trusted Device Management Modal
    // -------------------------------------------------------------------------
    async openDevicesModal() {
        let modal = document.getElementById('forgeTrustedDevicesModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'forgeTrustedDevicesModal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }
        modal.innerHTML = `
            <div class="modal-window" style="width:min(620px,95vw);">
                <div class="modal-header">
                    <div>
                        <span class="wizard-modal-eyebrow">FORGE SECURITY</span>
                        <h3 style="margin:2px 0 0 0;color:#fff;">Trusted Devices & Sessions</h3>
                    </div>
                    <button type="button" class="btn-close-modal" onclick="document.getElementById('forgeTrustedDevicesModal').classList.remove('active')">×</button>
                </div>
                <div class="modal-body" id="forgeTrustedDevicesBody" style="padding:18px;max-height:65vh;overflow-y:auto;">
                    <div style="color:var(--text-muted);font-size:13px;">Loading trusted devices...</div>
                </div>
                <div class="modal-footer" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <button type="button" class="action-btn-ghost danger" style="width:auto;" onclick="document.getElementById('forgeTrustedDevicesModal').classList.remove('active'); ForgeSecurityGate.lock(true);">🔒 Lock FORGE Now</button>
                    <button type="button" class="btn-primary" onclick="document.getElementById('forgeTrustedDevicesModal').classList.remove('active')">Done</button>
                </div>
            </div>
        `;
        modal.classList.add('active');

        const body = document.getElementById('forgeTrustedDevicesBody');
        try {
            const res = await this._apiRequest('devices', { method: 'GET' });
            if (!res.ok) {
                body.innerHTML = `<div class="yt-empty-state">${res.data?.error || 'Sign in with your FORGE account to manage trusted devices.'}</div>`;
                return;
            }
            const devices = res.data?.devices || [];
            if (devices.length === 0) {
                body.innerHTML = `<div class="yt-empty-state">No trusted devices enrolled yet.</div>`;
                return;
            }
            body.innerHTML = devices.map(dev => `
                <div class="cb-deadline-row" style="margin-bottom:8px;align-items:center;">
                    <div>
                        <div style="font-weight:700;color:#fff;font-size:13.5px;">
                            ${this._escapeHtml(dev.deviceLabel)}
                            ${dev.isCurrentDevice ? `<span class="track-chip gold" style="margin-left:6px;">This Device</span>` : ''}
                        </div>
                        <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
                            Status: <b style="color:${dev.trustStatus === 'TRUSTED' ? '#2dd4bf' : '#f87171'};">${dev.trustStatus}</b>
                            · Last verified: ${dev.lastVerifiedAt ? new Date(dev.lastVerifiedAt).toLocaleString() : '—'}
                        </div>
                    </div>
                    ${dev.trustStatus === 'TRUSTED'
                        ? `<button type="button" class="action-btn-ghost danger cb-xs" style="width:auto;" onclick="ForgeSecurityGate.revokeDevice('${this._escapeHtml(dev.id)}')">Revoke</button>`
                        : `<span class="track-chip">Revoked</span>`
                    }
                </div>
            `).join('');
        } catch {
            body.innerHTML = `<div class="yt-empty-state">Could not reach security service to load devices.</div>`;
        }
    },

    async revokeDevice(deviceId) {
        if (!deviceId || !confirm('Revoke trust for this device? It will require PIN verification on next access.')) return;
        try {
            const res = await this._apiRequest('revoke-device', { method: 'POST', body: { deviceId } });
            if (res.ok && res.data?.revoked) {
                if (res.data.currentDeviceRevoked) {
                    const modal = document.getElementById('forgeTrustedDevicesModal');
                    if (modal) modal.classList.remove('active');
                    await this.lock(false);
                } else {
                    await this.openDevicesModal();
                }
            }
        } catch {
            if (typeof showToast === 'function') showToast('Failed to revoke device.', 'error');
        }
    },

    // -------------------------------------------------------------------------
    // UI Mounting & State Rendering
    // -------------------------------------------------------------------------
    ensureOverlayMounted() {
        let el = document.getElementById('forgeSecurityGateOverlay');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'forgeSecurityGateOverlay';
        el.className = 'forge-sec-overlay';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-labelledby', 'forgeSecTitle');
        el.innerHTML = `
            <div class="forge-sec-card">
                <div class="forge-sec-brand">
                    <span class="forge-sec-badge">F</span>
                    <span>FORGE</span>
                </div>

                <div class="forge-sec-scanner" id="forgeSecScanner" aria-hidden="true">
                    <div class="forge-sec-ring"></div>
                    <svg class="forge-sec-fp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 11c0 3.5-1 6-2 8"/>
                        <path d="M8 11a4 4 0 0 1 8 0c0 2.5-.5 5-1.5 7.5"/>
                        <path d="M5.5 11a6.5 6.5 0 0 1 13 0c0 3-.8 6-2 8.5"/>
                        <path d="M3 10.5A9 9 0 0 1 21 10.5c0 2-.3 4-1 6"/>
                        <path d="M12 11v2.5c0 2-.5 3.8-1 5"/>
                    </svg>
                </div>

                <h1 id="forgeSecTitle" class="forge-sec-title">FORGE SECURITY</h1>
                <p id="forgeSecSubtitle" class="forge-sec-subtitle">Verify your trusted device to continue.</p>

                <div id="forgeSecStatusPill" class="forge-sec-status-pill is-verifying">
                    <span class="forge-sec-dot"></span>
                    <span id="forgeSecStatusText">Verifying device...</span>
                </div>

                <form id="forgeSecPinForm" class="forge-sec-form" autocomplete="off" novalidate>
                    <label for="forgeSecPinInput" class="forge-sec-label">4-Digit Access PIN</label>
                    <div class="forge-sec-input-wrap">
                        <input
                            type="password"
                            id="forgeSecPinInput"
                            class="forge-sec-pin-input"
                            inputmode="numeric"
                            pattern="[0-9]*"
                            maxlength="4"
                            placeholder="••••"
                            autocomplete="one-time-code"
                            aria-label="Four-digit security PIN"
                        />
                        <button type="button" id="forgeSecToggleEye" class="forge-sec-eye-btn" aria-label="Show or hide PIN" title="Show/Hide PIN">👁</button>
                    </div>

                    <div id="forgeSecErrorBox" class="forge-sec-error" style="display:none;"></div>

                    <button type="submit" id="forgeSecUnlockBtn" class="forge-sec-unlock-btn">Unlock</button>

                    <div class="forge-sec-secondary-actions">
                        <button type="button" id="forgeSecRetryBtn" class="forge-sec-link-btn" style="display:none;">↻ Retry verification</button>
                        <button type="button" id="forgeSecCancelComebackBtn" class="forge-sec-link-btn" style="display:none;">← Back to Dashboard</button>
                    </div>
                </form>

                <div class="forge-sec-footnote" id="forgeSecDeviceHint">
                    Device verification powered by FingerprintJS · Session secured server-side
                </div>
            </div>
        `;
        document.body.appendChild(el);
        this._bindOverlayEvents();
        return el;
    },

    _bindOverlayEvents() {
        const form = document.getElementById('forgeSecPinForm');
        const input = document.getElementById('forgeSecPinInput');
        const eyeBtn = document.getElementById('forgeSecToggleEye');
        const retryBtn = document.getElementById('forgeSecRetryBtn');
        const cancelBtn = document.getElementById('forgeSecCancelComebackBtn');

        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.submitPin();
            });
        }

        if (input) {
            input.addEventListener('input', () => {
                const digits = input.value.replace(/\D/g, '');
                if (input.value !== digits) input.value = digits;
                if (input.value.length > 4) {
                    input.value = input.value.slice(0, 4);
                }
            });
            input.addEventListener('keydown', (e) => {
                // Allow control/navigation keys
                if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey) {
                    return;
                }
                if (!/^\d$/.test(e.key)) {
                    e.preventDefault();
                    return;
                }
                if (input.value.length >= 4 && input.selectionStart === input.selectionEnd) {
                    e.preventDefault();
                }
            });
            input.addEventListener('paste', (e) => {
                e.preventDefault();
                const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
                const digits = pasted.replace(/\D/g, '');
                if (digits.length !== 4) {
                    this._lastErrorMessage = 'PIN must be exactly 4 numeric digits.';
                    this.setState(this.UI_STATES.INCORRECT_PIN, this._lastErrorMessage);
                    return;
                }
                input.value = digits;
            });
        }

        if (eyeBtn && input) {
            eyeBtn.addEventListener('click', () => {
                this.showPin = !this.showPin;
                input.type = this.showPin ? 'text' : 'password';
                eyeBtn.textContent = this.showPin ? '🙈' : '👁';
            });
        }

        if (retryBtn) {
            retryBtn.addEventListener('click', async () => {
                await this.getVisitorId(true);
                await this.checkServerStatus(this.mode);
            });
        }

        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => this.cancelComebackGate());
        }
    },

    setVisualLocked(locked, mode = 'global') {
        const overlay = this.ensureOverlayMounted();
        const cancelBtn = document.getElementById('forgeSecCancelComebackBtn');
        const subtitle = document.getElementById('forgeSecSubtitle');

        if (locked) {
            overlay.classList.add('active');
            document.body.classList.add('forge-security-locked');
            if (mode === 'comeback') {
                document.body.classList.add('forge-comeback-locked');
                if (subtitle) subtitle.textContent = 'Additional verification required to open COMEBACK.';
                if (cancelBtn) cancelBtn.style.display = 'inline-block';
            } else {
                document.body.classList.remove('forge-comeback-locked');
                if (subtitle) subtitle.textContent = 'Verify your trusted device to continue.';
                if (cancelBtn) cancelBtn.style.display = 'none';
            }
            const input = document.getElementById('forgeSecPinInput');
            if (input && this.state !== this.UI_STATES.LOCKED_OUT) {
                setTimeout(() => input.focus(), 120);
            }
        } else {
            overlay.classList.remove('active');
            if (mode === 'comeback') {
                document.body.classList.remove('forge-comeback-locked');
                if (this.isGloballyUnlocked) {
                    document.body.classList.remove('forge-security-locked');
                }
            } else {
                document.body.classList.remove('forge-security-locked');
                document.body.classList.remove('forge-comeback-locked');
            }
        }
    },

    setState(nextState, message = '') {
        this.state = nextState;
        this.ensureOverlayMounted();

        const scanner = document.getElementById('forgeSecScanner');
        const pill = document.getElementById('forgeSecStatusPill');
        const statusText = document.getElementById('forgeSecStatusText');
        const errorBox = document.getElementById('forgeSecErrorBox');
        const unlockBtn = document.getElementById('forgeSecUnlockBtn');
        const input = document.getElementById('forgeSecPinInput');
        const retryBtn = document.getElementById('forgeSecRetryBtn');
        const hint = document.getElementById('forgeSecDeviceHint');

        const stateLabels = {
            VERIFYING: 'Verifying device...',
            TRUSTED: 'Trusted device recognized',
            PIN_REQUIRED: 'PIN required',
            INCORRECT_PIN: 'Incorrect PIN',
            LOCKED_OUT: 'Too many attempts',
            FINGERPRINT_UNAVAILABLE: 'Fingerprint unavailable',
            GRANTED: 'Access granted'
        };

        if (statusText) statusText.textContent = stateLabels[nextState] || nextState;
        if (pill) pill.className = `forge-sec-status-pill is-${nextState.toLowerCase()}`;
        if (scanner) scanner.className = `forge-sec-scanner is-${nextState.toLowerCase()}`;

        const showError = Boolean(message) && [
            this.UI_STATES.INCORRECT_PIN,
            this.UI_STATES.LOCKED_OUT,
            this.UI_STATES.FINGERPRINT_UNAVAILABLE,
            this.UI_STATES.PIN_REQUIRED
        ].includes(nextState);

        if (errorBox) {
            errorBox.style.display = showError ? 'block' : 'none';
            errorBox.textContent = message || '';
            errorBox.className = `forge-sec-error ${(nextState === this.UI_STATES.INCORRECT_PIN || nextState === this.UI_STATES.LOCKED_OUT) ? 'is-danger' : 'is-info'}`;
        }

        const isLockedOut = nextState === this.UI_STATES.LOCKED_OUT;
        if (unlockBtn) unlockBtn.disabled = isLockedOut || this._submitting || nextState === this.UI_STATES.GRANTED;
        if (input) input.disabled = isLockedOut || nextState === this.UI_STATES.GRANTED;
        if (retryBtn) retryBtn.style.display = (this._lastServiceError || nextState === this.UI_STATES.FINGERPRINT_UNAVAILABLE) ? 'inline-block' : 'none';

        if (hint) {
            hint.textContent = this.fingerprintStatus === 'ready'
                ? 'Device fingerprint ready · Server-verified HttpOnly session'
                : 'Fingerprint unavailable in this browser · PIN recovery active';
        }
    },

    _setUnlockBtnLoading(loading) {
        const btn = document.getElementById('forgeSecUnlockBtn');
        if (!btn) return;
        btn.disabled = loading;
        btn.textContent = loading ? 'Verifying...' : 'Unlock';
    },

    _escapeHtml(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
};

if (typeof window !== 'undefined') {
    window.ForgeSecurityGate = ForgeSecurityGate;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ForgeSecurityGate };
}
