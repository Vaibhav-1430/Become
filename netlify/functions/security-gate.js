/**
 * FORGE — Device Fingerprint + PIN Security Gate (Netlify Serverless Function)
 *
 * Environment variables required (STRICTLY SERVER-ONLY):
 *   FORGE_ACCESS_PIN           - 4-digit access PIN (never exposed to browser)
 *   FORGE_SESSION_SECRET       - 32+ byte random signing secret for HMAC cookies (falls back to BYOK_ENCRYPTION_SECRET)
 *   NEXT_PUBLIC_SUPABASE_URL   - Supabase project URL
 *   SUPABASE_SERVICE_ROLE_KEY  - Used for server-side trusted device checks & audit logging
 *
 * Security guarantees:
 *   - Constant-time PIN comparison via crypto.timingSafeEqual on SHA-256 digests
 *   - Strict 4-digit numeric validation (/^\d{4}$/)
 *   - Never logs submitted PINs or raw visitorIds
 *   - Rate limiting + 15-minute lockout after 5 failed attempts
 *   - Signed HttpOnly SameSite=Lax (+ Secure over HTTPS) session cookies
 *   - Trusted device records bound strictly to verified Supabase JWT user_id
 */

const crypto = require('crypto');

const COOKIE_NAME = 'forge_sec_session';
const GLOBAL_SESSION_TTL_SEC = 8 * 60 * 60;      // 8 hours
const COMEBACK_SESSION_TTL_SEC = 30 * 60;        // 30 minutes elevated TTL
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;      // 15 minutes
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;        // 15 minutes rolling window

// Process-local ephemeral fallback secret if env var is missing (never a hardcoded string)
let _ephemeralFallbackSecret = null;

// In-memory rate-limit map (supplemented by Supabase forge_security_audit across cold starts)
const _rateLimitStore = new Map();

// Cached Supabase admin client
let _supabaseAdmin = null;
let _supabaseAdminKey = '';

function getSessionSecret() {
    const raw = (
        process.env.FORGE_SESSION_SECRET ||
        process.env.BYOK_ENCRYPTION_SECRET ||
        process.env.ENCRYPTION_SECRET ||
        ''
    ).trim();
    if (raw.length >= 16) {
        return crypto.createHash('sha256').update(`forge-sec:${raw}`).digest();
    }
    if (!_ephemeralFallbackSecret) {
        console.warn('[security-gate] FORGE_SESSION_SECRET is not set; using ephemeral in-process secret. Configure FORGE_SESSION_SECRET in Netlify env vars for persistent sessions.');
        _ephemeralFallbackSecret = crypto.randomBytes(32);
    }
    return _ephemeralFallbackSecret;
}

function getExpectedPin() {
    const raw = String(process.env.FORGE_ACCESS_PIN || '').trim().replace(/^["']|["']$/g, '').trim();
    return /^\d{4}$/.test(raw) ? raw : null;
}

function timingSafePinMatch(submitted, expected) {
    if (!submitted || !expected || !/^\d{4}$/.test(submitted) || !/^\d{4}$/.test(expected)) {
        return false;
    }
    const hSub = crypto.createHash('sha256').update(submitted).digest();
    const hExp = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(hSub, hExp);
}

function hmacHex(value, purpose = 'fp') {
    return crypto.createHmac('sha256', getSessionSecret())
        .update(`${purpose}:${String(value || '')}`)
        .digest('hex');
}

function base64UrlEncode(str) {
    return Buffer.from(str, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
}

function base64UrlDecode(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
    return Buffer.from(b64, 'base64').toString('utf8');
}

function signSessionToken(payload) {
    const body = base64UrlEncode(JSON.stringify(payload));
    const sig = crypto.createHmac('sha256', getSessionSecret())
        .update(`sess:${body}`)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
    return `${body}.${sig}`;
}

function verifySessionToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    if (!body || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', getSessionSecret())
        .update(`sess:${body}`)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
    }
    try {
        const parsed = JSON.parse(base64UrlDecode(body));
        if (!parsed || parsed.v !== 1 || !parsed.exp) return null;
        return parsed;
    } catch {
        return null;
    }
}

function parseCookies(cookieHeader) {
    const out = {};
    if (!cookieHeader || typeof cookieHeader !== 'string') return out;
    cookieHeader.split(';').forEach(pair => {
        const idx = pair.indexOf('=');
        if (idx <= 0) return;
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (!k) return;
        try {
            out[k] = decodeURIComponent(v);
        } catch {
            out[k] = v;
        }
    });
    return out;
}

function isHttpsRequest(event) {
    const proto = String(event.headers['x-forwarded-proto'] || event.headers['X-Forwarded-Proto'] || '').toLowerCase();
    if (proto === 'https') return true;
    const origin = String(event.headers['origin'] || event.headers['Origin'] || '').toLowerCase();
    if (origin.startsWith('https://')) return true;
    if (process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production') return true;
    return false;
}

function buildSessionCookie(token, maxAgeSec, event) {
    const parts = [
        `${COOKIE_NAME}=${encodeURIComponent(token)}`,
        'HttpOnly',
        'Path=/',
        'SameSite=Lax',
        `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`
    ];
    if (isHttpsRequest(event)) {
        parts.push('Secure');
    }
    return parts.join('; ');
}

function clearSessionCookie(event) {
    return buildSessionCookie('', 0, event);
}

function getClientIp(event) {
    const raw = (
        event.headers['x-nf-client-connection-ip'] ||
        event.headers['x-forwarded-for'] ||
        event.headers['X-Forwarded-For'] ||
        event.headers['client-ip'] ||
        'local'
    );
    return String(raw).split(',')[0].trim() || 'local';
}

function deriveDeviceLabel(userAgent, requestedLabel) {
    if (requestedLabel && typeof requestedLabel === 'string') {
        const clean = requestedLabel.replace(/[^\w\s().\/-]/g, '').trim().slice(0, 64);
        if (clean.length >= 3) return clean;
    }
    const ua = String(userAgent || '');
    let browser = 'Browser';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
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
}

function getSupabaseAdmin() {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!url || !key) return null;
    if (_supabaseAdmin && _supabaseAdminKey === `${url}:${key.slice(0, 8)}`) {
        return _supabaseAdmin;
    }
    try {
        const { createClient } = require('@supabase/supabase-js');
        _supabaseAdmin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
        _supabaseAdminKey = `${url}:${key.slice(0, 8)}`;
        return _supabaseAdmin;
    } catch (e) {
        console.warn('[security-gate] Supabase client init error:', e.message);
        return null;
    }
}

function getSupabasePublicClient() {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const key = (
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        ''
    ).trim();
    if (!url || !key) return null;
    try {
        const { createClient } = require('@supabase/supabase-js');
        return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    } catch {
        return null;
    }
}

async function getVerifiedUser(event) {
    const authHeader = event.headers['authorization'] || event.headers['Authorization'] || '';
    let token = '';
    if (authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
    }
    if (!token) return { userId: null, supabaseUnavailable: false, hasToken: false };

    const sb = getSupabasePublicClient();
    if (!sb) return { userId: null, supabaseUnavailable: true, hasToken: true };

    try {
        const { data, error } = await sb.auth.getUser(token);
        if (error) {
            // Distinguish network/server unavailability from invalid JWT
            const msg = String(error.message || '').toLowerCase();
            if (msg.includes('fetch') || msg.includes('network') || msg.includes('timeout')) {
                return { userId: null, supabaseUnavailable: true, hasToken: true };
            }
            return { userId: null, supabaseUnavailable: false, hasToken: true };
        }
        return { userId: data?.user?.id || null, supabaseUnavailable: false, hasToken: true };
    } catch {
        return { userId: null, supabaseUnavailable: true, hasToken: true };
    }
}

async function checkRateLimit(rateKey) {
    const now = Date.now();
    const mem = _rateLimitStore.get(rateKey);
    if (mem && mem.lockedUntil && mem.lockedUntil > now) {
        return {
            locked: true,
            failedCount: mem.failedCount,
            lockedUntil: new Date(mem.lockedUntil).toISOString(),
            retryAfterSeconds: Math.ceil((mem.lockedUntil - now) / 1000)
        };
    }

    // Check persistent Supabase audit table if admin client is configured
    const sb = getSupabaseAdmin();
    if (sb) {
        try {
            const sinceIso = new Date(now - ATTEMPT_WINDOW_MS).toISOString();
            const { data, error } = await sb
                .from('forge_security_audit')
                .select('event_type, failed_count, locked_until, created_at')
                .eq('rate_key', rateKey)
                .gte('created_at', sinceIso)
                .order('created_at', { ascending: false })
                .limit(10);

            if (!error && Array.isArray(data) && data.length > 0) {
                const lockRow = data.find(r => r.locked_until && new Date(r.locked_until).getTime() > now);
                if (lockRow) {
                    const luMs = new Date(lockRow.locked_until).getTime();
                    _rateLimitStore.set(rateKey, { failedCount: MAX_FAILED_ATTEMPTS, firstFailAt: now, lockedUntil: luMs });
                    return {
                        locked: true,
                        failedCount: MAX_FAILED_ATTEMPTS,
                        lockedUntil: lockRow.locked_until,
                        retryAfterSeconds: Math.ceil((luMs - now) / 1000)
                    };
                }
                // Count consecutive failures since last PIN_VERIFIED
                let fails = 0;
                for (const row of data) {
                    if (row.event_type === 'PIN_VERIFIED' || row.event_type === 'COMEBACK_UNLOCKED') break;
                    if (row.event_type === 'PIN_FAILED') fails++;
                }
                return { locked: false, failedCount: fails, lockedUntil: null, retryAfterSeconds: 0 };
            }
        } catch {
            // Fall through to memory state
        }
    }

    if (mem && (now - mem.firstFailAt) > ATTEMPT_WINDOW_MS) {
        _rateLimitStore.delete(rateKey);
        return { locked: false, failedCount: 0, lockedUntil: null, retryAfterSeconds: 0 };
    }
    return { locked: false, failedCount: mem ? mem.failedCount : 0, lockedUntil: null, retryAfterSeconds: 0 };
}

async function recordFailedAttempt(rateKey, userId) {
    const now = Date.now();
    let mem = _rateLimitStore.get(rateKey);
    if (!mem || (now - mem.firstFailAt) > ATTEMPT_WINDOW_MS || (mem.lockedUntil && mem.lockedUntil <= now)) {
        mem = { failedCount: 0, firstFailAt: now, lockedUntil: null };
    }
    mem.failedCount += 1;
    let lockedUntilIso = null;
    if (mem.failedCount >= MAX_FAILED_ATTEMPTS) {
        mem.lockedUntil = now + LOCKOUT_DURATION_MS;
        lockedUntilIso = new Date(mem.lockedUntil).toISOString();
    }
    _rateLimitStore.set(rateKey, mem);

    const sb = getSupabaseAdmin();
    if (sb) {
        try {
            await sb.from('forge_security_audit').insert([{
                rate_key: rateKey,
                user_id: userId || null,
                event_type: lockedUntilIso ? 'LOCKOUT' : 'PIN_FAILED',
                failed_count: mem.failedCount,
                locked_until: lockedUntilIso
            }]);
        } catch {
            // Memory rate limiting still enforced
        }
    }
    return {
        failedCount: mem.failedCount,
        locked: Boolean(lockedUntilIso),
        lockedUntil: lockedUntilIso,
        retryAfterSeconds: lockedUntilIso ? Math.ceil(LOCKOUT_DURATION_MS / 1000) : 0,
        remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - mem.failedCount)
    };
}

async function clearFailedAttempts(rateKey, userId, eventType = 'PIN_VERIFIED') {
    _rateLimitStore.delete(rateKey);
    const sb = getSupabaseAdmin();
    if (sb) {
        try {
            await sb.from('forge_security_audit').insert([{
                rate_key: rateKey,
                user_id: userId || null,
                event_type: eventType,
                failed_count: 0,
                locked_until: null
            }]);
        } catch {
            // Non-blocking audit log
        }
    }
}

async function logAuditEvent(rateKey, userId, eventType) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    try {
        await sb.from('forge_security_audit').insert([{
            rate_key: rateKey,
            user_id: userId || null,
            event_type: eventType,
            failed_count: 0
        }]);
    } catch {
        // Non-blocking audit log
    }
}

async function upsertTrustedDevice(userId, fpHash, deviceLabel, userAgent) {
    const sb = getSupabaseAdmin();
    if (!sb || !userId || !fpHash) return { persisted: false, unavailable: !sb };
    try {
        const nowIso = new Date().toISOString();
        const safeUa = String(userAgent || '').slice(0, 180);
        const { error } = await sb
            .from('forge_trusted_devices')
            .upsert([{
                user_id: userId,
                visitor_id_hash: fpHash,
                device_label: deviceLabel,
                trust_status: 'TRUSTED',
                last_verified_at: nowIso,
                last_user_agent: safeUa,
                updated_at: nowIso
            }], { onConflict: 'user_id,visitor_id_hash' });
        if (error) {
            console.warn('[security-gate] upsertTrustedDevice error:', error.message);
            return { persisted: false, unavailable: true };
        }
        return { persisted: true, unavailable: false };
    } catch (e) {
        console.warn('[security-gate] upsertTrustedDevice exception:', e.message);
        return { persisted: false, unavailable: true };
    }
}

async function checkTrustedDeviceInDb(userId, fpHash) {
    const sb = getSupabaseAdmin();
    if (!sb || !userId || !fpHash) return { found: false, trusted: false, unavailable: !sb };
    try {
        const { data, error } = await sb
            .from('forge_trusted_devices')
            .select('id, trust_status, device_label, last_verified_at')
            .eq('user_id', userId)
            .eq('visitor_id_hash', fpHash)
            .maybeSingle();
        if (error) {
            console.warn('[security-gate] checkTrustedDeviceInDb error:', error.message);
            return { found: false, trusted: false, unavailable: true };
        }
        if (!data) return { found: false, trusted: false, unavailable: false };
        return {
            found: true,
            trusted: data.trust_status === 'TRUSTED',
            device: { id: data.id, label: data.device_label, lastVerifiedAt: data.last_verified_at },
            unavailable: false
        };
    } catch {
        return { found: false, trusted: false, unavailable: true };
    }
}

function makeHeaders(event, extraCookie = null) {
    const origin = event.headers['origin'] || event.headers['Origin'] || '';
    const headers = {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Forge-Visitor-Id',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Credentials': 'true'
    };
    if (origin) {
        headers['Access-Control-Allow-Origin'] = origin;
    }
    if (extraCookie) {
        headers['Set-Cookie'] = extraCookie;
    }
    return headers;
}

function parseJsonBody(event) {
    if (!event.body) return {};
    try {
        const raw = event.isBase64Encoded
            ? Buffer.from(event.body, 'base64').toString('utf8')
            : event.body;
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
        return {};
    }
}

function normalizeVisitorId(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (trimmed.length < 8 || trimmed.length > 128) return '';
    if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return '';
    return trimmed;
}

const VALID_ACTIONS = new Set(['status', 'verify-pin', 'verify-session', 'lock', 'devices', 'revoke-device']);

function resolveAction(event, body) {
    // 1. Explicit queryStringParameters.action (direct /.netlify/functions/security-gate?action=... calls)
    const q = event.queryStringParameters || {};
    if (q.action && VALID_ACTIONS.has(String(q.action).trim().toLowerCase())) {
        return String(q.action).trim().toLowerCase();
    }

    // 2. Fallback: rawQuery / rawUrl (handles Netlify status=200 proxy rewrites)
    if (event.rawQuery) {
        try {
            const sp = new URLSearchParams(event.rawQuery);
            const rqAction = String(sp.get('action') || '').trim().toLowerCase();
            if (VALID_ACTIONS.has(rqAction)) return rqAction;
        } catch {}
    }

    const rawPathCandidates = [];
    if (event.path) rawPathCandidates.push(String(event.path));
    if (event.rawUrl) {
        try {
            const u = new URL(event.rawUrl);
            const uAction = String(u.searchParams.get('action') || '').trim().toLowerCase();
            if (VALID_ACTIONS.has(uAction)) return uAction;
            rawPathCandidates.push(u.pathname);
        } catch {}
    }

    // 3. Path suffix matching (Netlify preserves original /api/security/<action> path on status=200 rewrites)
    for (const candidate of rawPathCandidates) {
        const clean = candidate.replace(/\/+$/, '').toLowerCase();
        for (const known of VALID_ACTIONS) {
            if (clean.endsWith(`/api/security/${known}`) || clean.endsWith(`/security-gate/${known}`) || clean.endsWith(`/${known}`)) {
                return known;
            }
        }
    }

    // 4. Explicit body.action fallback
    if (body && typeof body.action === 'string') {
        const ba = body.action.trim().toLowerCase();
        if (VALID_ACTIONS.has(ba)) return ba;
    }

    // 5. Only default to 'status' on GET requests; never silently mask POST actions as status
    if (event.httpMethod === 'GET') return 'status';
    return '';
}

exports.handler = async function (event) {
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: makeHeaders(event), body: '' };
    }

    const q = event.queryStringParameters || {};
    const body = event.httpMethod === 'POST' ? parseJsonBody(event) : {};
    const action = resolveAction(event, body);
    if (!action) {
        return {
            statusCode: 400,
            headers: makeHeaders(event),
            body: JSON.stringify({ error: 'Unknown or missing security action.' })
        };
    }
    const ip = getClientIp(event);
    const userAgent = event.headers['user-agent'] || event.headers['User-Agent'] || '';
    const cookies = parseCookies(event.headers['cookie'] || event.headers['Cookie'] || '');
    const sessionToken = cookies[COOKIE_NAME] || '';
    const existingSession = verifySessionToken(sessionToken);

    const { userId, supabaseUnavailable } = await getVerifiedUser(event);
    const rateKey = hmacHex(`${ip}:${userId || 'anon'}`, 'rl');
    const pinConfigured = getExpectedPin() !== null;
    const supabaseConfigured = Boolean(getSupabaseAdmin());

    // Helper: validate cookie against current user & fingerprint
    async function evaluateSession(requireComebackScope = false) {
        const rawVisitor = normalizeVisitorId(
            body.visitorId ||
            event.headers['x-forge-visitor-id'] ||
            event.headers['X-Forge-Visitor-Id'] ||
            q.visitorId ||
            ''
        );
        const currentFpHash = rawVisitor ? hmacHex(rawVisitor, 'fp') : '';
        const nowSec = Math.floor(Date.now() / 1000);

        if (!existingSession) {
            // Even without session cookie, check if this user + fingerprint is already known in DB
            let trustedKnown = false;
            let dbUnavailable = supabaseUnavailable;
            if (userId && currentFpHash) {
                const dbCheck = await checkTrustedDeviceInDb(userId, currentFpHash);
                trustedKnown = dbCheck.trusted;
                if (dbCheck.unavailable) dbUnavailable = true;
            }
            return {
                unlocked: false,
                comebackUnlocked: false,
                trustedDevice: trustedKnown,
                fingerprintAvailable: Boolean(currentFpHash),
                fingerprintMismatch: false,
                reason: trustedKnown ? 'SESSION_EXPIRED' : 'NO_SESSION',
                state: currentFpHash ? (trustedKnown ? 'PIN_REQUIRED' : 'PIN_REQUIRED') : 'FINGERPRINT_UNAVAILABLE',
                supabaseUnavailable: dbUnavailable
            };
        }

        // Check expiration
        if (existingSession.exp <= nowSec) {
            return {
                unlocked: false,
                comebackUnlocked: false,
                trustedDevice: false,
                fingerprintAvailable: Boolean(currentFpHash),
                fingerprintMismatch: false,
                reason: 'SESSION_EXPIRED',
                state: 'PIN_REQUIRED',
                supabaseUnavailable
            };
        }

        // If user is authenticated and session was either anonymous or bound to a DIFFERENT user, require re-verification
        if (userId && (!existingSession.uid || existingSession.uid !== userId)) {
            return {
                unlocked: false,
                comebackUnlocked: false,
                trustedDevice: false,
                fingerprintAvailable: Boolean(currentFpHash),
                fingerprintMismatch: false,
                reason: existingSession.uid ? 'USER_CHANGED' : 'USER_ENROLLMENT_REQUIRED',
                state: 'PIN_REQUIRED',
                supabaseUnavailable
            };
        }

        // Verify fingerprint match when session was bound to a fingerprint
        if (existingSession.fpHash && currentFpHash && existingSession.fpHash !== currentFpHash) {
            await logAuditEvent(rateKey, userId || existingSession.uid, 'FINGERPRINT_MISMATCH');
            return {
                unlocked: false,
                comebackUnlocked: false,
                trustedDevice: false,
                fingerprintAvailable: true,
                fingerprintMismatch: true,
                reason: 'FINGERPRINT_MISMATCH',
                state: 'PIN_REQUIRED',
                supabaseUnavailable
            };
        }

        // Verify trusted device has not been revoked in Supabase (when DB available and user known)
        let trustedDevice = Boolean(existingSession.fpHash);
        let dbUnavailable = supabaseUnavailable;
        const effectiveUid = userId || existingSession.uid;
        if (effectiveUid && existingSession.fpHash && supabaseConfigured) {
            const dbCheck = await checkTrustedDeviceInDb(effectiveUid, existingSession.fpHash);
            if (dbCheck.unavailable) {
                dbUnavailable = true;
            } else if (dbCheck.found && !dbCheck.trusted) {
                return {
                    unlocked: false,
                    comebackUnlocked: false,
                    trustedDevice: false,
                    fingerprintAvailable: Boolean(currentFpHash),
                    fingerprintMismatch: false,
                    reason: 'DEVICE_REVOKED',
                    state: 'PIN_REQUIRED',
                    supabaseUnavailable: dbUnavailable
                };
            } else {
                trustedDevice = dbCheck.trusted;
            }
        }

        const comebackUnlocked = Boolean(existingSession.cbExp && existingSession.cbExp > nowSec);
        if (requireComebackScope && !comebackUnlocked) {
            return {
                unlocked: true,
                comebackUnlocked: false,
                trustedDevice,
                fingerprintAvailable: Boolean(currentFpHash),
                fingerprintMismatch: false,
                reason: 'COMEBACK_PIN_REQUIRED',
                state: trustedDevice ? 'TRUSTED' : 'PIN_REQUIRED',
                sessionExpiresAt: new Date(existingSession.exp * 1000).toISOString(),
                comebackExpiresAt: null,
                supabaseUnavailable: dbUnavailable
            };
        }

        return {
            unlocked: true,
            comebackUnlocked,
            trustedDevice,
            fingerprintAvailable: Boolean(currentFpHash),
            fingerprintMismatch: false,
            reason: 'VALID',
            state: trustedDevice ? 'TRUSTED' : 'GRANTED',
            sessionExpiresAt: new Date(existingSession.exp * 1000).toISOString(),
            comebackExpiresAt: existingSession.cbExp ? new Date(existingSession.cbExp * 1000).toISOString() : null,
            supabaseUnavailable: dbUnavailable
        };
    }

    // -------------------------------------------------------------------------
    // ACTION: status
    // -------------------------------------------------------------------------
    if (action === 'status') {
        const evalRes = await evaluateSession(false);
        const rl = await checkRateLimit(rateKey);
        return {
            statusCode: 200,
            headers: makeHeaders(event),
            body: JSON.stringify({
                ...evalRes,
                lockedOut: rl.locked,
                lockedUntil: rl.lockedUntil,
                retryAfterSeconds: rl.retryAfterSeconds,
                pinConfigured,
                supabaseConfigured
            })
        };
    }

    // -------------------------------------------------------------------------
    // ACTION: verify-session (used by COMEBACK gate)
    // -------------------------------------------------------------------------
    if (action === 'verify-session') {
        const requireComeback = body.scope === 'comeback' || q.scope === 'comeback';
        const evalRes = await evaluateSession(requireComeback);
        return {
            statusCode: 200,
            headers: makeHeaders(event),
            body: JSON.stringify({
                valid: requireComeback ? (evalRes.unlocked && evalRes.comebackUnlocked) : evalRes.unlocked,
                ...evalRes,
                pinConfigured,
                supabaseConfigured
            })
        };
    }

    // -------------------------------------------------------------------------
    // ACTION: verify-pin (server-side constant-time comparison + device enrollment)
    // -------------------------------------------------------------------------
    if (action === 'verify-pin' && event.httpMethod === 'POST') {
        const expectedPin = getExpectedPin();
        if (!expectedPin) {
            return {
                statusCode: 503,
                headers: makeHeaders(event),
                body: JSON.stringify({
                    verified: false,
                    reason: 'CONFIG_MISSING',
                    state: 'PIN_REQUIRED',
                    message: 'FORGE_ACCESS_PIN is not configured on the server.'
                })
            };
        }

        const rl = await checkRateLimit(rateKey);
        if (rl.locked) {
            return {
                statusCode: 429,
                headers: makeHeaders(event),
                body: JSON.stringify({
                    verified: false,
                    reason: 'LOCKED_OUT',
                    state: 'LOCKED_OUT',
                    lockedUntil: rl.lockedUntil,
                    retryAfterSeconds: rl.retryAfterSeconds,
                    message: 'Too many failed attempts. Please wait before trying again.'
                })
            };
        }

        const submittedPin = typeof body.pin === 'string' ? body.pin.trim() : '';
        if (!/^\d{4}$/.test(submittedPin)) {
            return {
                statusCode: 400,
                headers: makeHeaders(event),
                body: JSON.stringify({
                    verified: false,
                    reason: 'INVALID_PIN_FORMAT',
                    state: 'INCORRECT_PIN',
                    message: 'PIN must be exactly 4 numeric digits.'
                })
            };
        }

        const matches = timingSafePinMatch(submittedPin, expectedPin);
        if (!matches) {
            const fail = await recordFailedAttempt(rateKey, userId);
            if (fail.locked) {
                return {
                    statusCode: 429,
                    headers: makeHeaders(event),
                    body: JSON.stringify({
                        verified: false,
                        reason: 'LOCKED_OUT',
                        state: 'LOCKED_OUT',
                        lockedUntil: fail.lockedUntil,
                        retryAfterSeconds: fail.retryAfterSeconds,
                        remainingAttempts: 0,
                        message: 'Too many failed attempts. Security gate temporarily locked.'
                    })
                };
            }
            return {
                statusCode: 401,
                headers: makeHeaders(event),
                body: JSON.stringify({
                    verified: false,
                    reason: 'INCORRECT_PIN',
                    state: 'INCORRECT_PIN',
                    remainingAttempts: fail.remainingAttempts,
                    message: `Incorrect PIN. ${fail.remainingAttempts} attempt${fail.remainingAttempts === 1 ? '' : 's'} remaining.`
                })
            };
        }

        // PIN matched — clear rate limit, enroll trusted device if authenticated, issue signed HttpOnly cookie
        const scope = body.scope === 'comeback' ? 'comeback' : 'global';
        await clearFailedAttempts(rateKey, userId, scope === 'comeback' ? 'COMEBACK_UNLOCKED' : 'PIN_VERIFIED');

        const rawVisitor = normalizeVisitorId(body.visitorId || '');
        const fpHash = rawVisitor ? hmacHex(rawVisitor, 'fp') : '';
        const deviceLabel = deriveDeviceLabel(userAgent, body.deviceLabel);

        let deviceEnrolled = false;
        let dbUnavailable = supabaseUnavailable;
        if (userId && fpHash) {
            const up = await upsertTrustedDevice(userId, fpHash, deviceLabel, userAgent);
            deviceEnrolled = up.persisted;
            if (up.unavailable) dbUnavailable = true;
            if (deviceEnrolled) {
                await logAuditEvent(rateKey, userId, 'DEVICE_ENROLLED');
            }
        }

        const nowSec = Math.floor(Date.now() / 1000);
        const sessionPayload = {
            v: 1,
            uid: userId || (existingSession?.uid || null),
            fpHash: fpHash || '',
            fpAvailable: Boolean(fpHash),
            scope,
            iat: nowSec,
            exp: nowSec + GLOBAL_SESSION_TTL_SEC,
            cbExp: nowSec + COMEBACK_SESSION_TTL_SEC
        };
        const signedToken = signSessionToken(sessionPayload);
        const cookieHeader = buildSessionCookie(signedToken, GLOBAL_SESSION_TTL_SEC, event);

        return {
            statusCode: 200,
            headers: makeHeaders(event, cookieHeader),
            body: JSON.stringify({
                verified: true,
                unlocked: true,
                comebackUnlocked: true,
                trustedDevice: deviceEnrolled || Boolean(fpHash),
                deviceEnrolled,
                fingerprintAvailable: Boolean(fpHash),
                state: 'GRANTED',
                reason: 'VERIFIED',
                sessionExpiresAt: new Date(sessionPayload.exp * 1000).toISOString(),
                comebackExpiresAt: new Date(sessionPayload.cbExp * 1000).toISOString(),
                supabaseUnavailable: dbUnavailable
            })
        };
    }

    // -------------------------------------------------------------------------
    // ACTION: lock (manual lock or sign-out)
    // -------------------------------------------------------------------------
    if (action === 'lock' && event.httpMethod === 'POST') {
        await logAuditEvent(rateKey, userId || existingSession?.uid, 'SESSION_LOCKED');
        return {
            statusCode: 200,
            headers: makeHeaders(event, clearSessionCookie(event)),
            body: JSON.stringify({ locked: true, state: 'PIN_REQUIRED' })
        };
    }

    // -------------------------------------------------------------------------
    // ACTION: devices (list authenticated user's trusted devices only)
    // -------------------------------------------------------------------------
    if (action === 'devices' && event.httpMethod === 'GET') {
        if (!userId) {
            return {
                statusCode: 401,
                headers: makeHeaders(event),
                body: JSON.stringify({ devices: [], error: 'Authentication required' })
            };
        }
        const sb = getSupabaseAdmin();
        if (!sb) {
            return {
                statusCode: 503,
                headers: makeHeaders(event),
                body: JSON.stringify({ devices: [], supabaseUnavailable: true, error: 'Supabase admin client unavailable' })
            };
        }
        const rawVisitor = normalizeVisitorId(
            event.headers['x-forge-visitor-id'] ||
            event.headers['X-Forge-Visitor-Id'] ||
            q.visitorId ||
            ''
        );
        const currentFpHash = rawVisitor ? hmacHex(rawVisitor, 'fp') : (existingSession?.fpHash || '');

        try {
            const { data, error } = await sb
                .from('forge_trusted_devices')
                .select('id, visitor_id_hash, device_label, trust_status, first_seen_at, last_verified_at')
                .eq('user_id', userId)
                .order('last_verified_at', { ascending: false });
            if (error) throw error;

            const devices = (data || []).map(row => ({
                id: row.id,
                deviceLabel: row.device_label,
                trustStatus: row.trust_status,
                firstSeenAt: row.first_seen_at,
                lastVerifiedAt: row.last_verified_at,
                isCurrentDevice: Boolean(currentFpHash && row.visitor_id_hash === currentFpHash)
            }));
            return {
                statusCode: 200,
                headers: makeHeaders(event),
                body: JSON.stringify({ devices })
            };
        } catch (e) {
            return {
                statusCode: 503,
                headers: makeHeaders(event),
                body: JSON.stringify({ devices: [], supabaseUnavailable: true, error: e.message })
            };
        }
    }

    // -------------------------------------------------------------------------
    // ACTION: revoke-device (user-scoped revocation)
    // -------------------------------------------------------------------------
    if (action === 'revoke-device' && event.httpMethod === 'POST') {
        if (!userId) {
            return {
                statusCode: 401,
                headers: makeHeaders(event),
                body: JSON.stringify({ revoked: false, error: 'Authentication required' })
            };
        }
        const deviceId = String(body.deviceId || '').trim();
        if (!deviceId) {
            return {
                statusCode: 400,
                headers: makeHeaders(event),
                body: JSON.stringify({ revoked: false, error: 'deviceId required' })
            };
        }
        const sb = getSupabaseAdmin();
        if (!sb) {
            return {
                statusCode: 503,
                headers: makeHeaders(event),
                body: JSON.stringify({ revoked: false, supabaseUnavailable: true })
            };
        }
        try {
            const { data: target, error: fetchErr } = await sb
                .from('forge_trusted_devices')
                .select('id, visitor_id_hash')
                .eq('id', deviceId)
                .eq('user_id', userId)
                .maybeSingle();
            if (fetchErr || !target) {
                return {
                    statusCode: 404,
                    headers: makeHeaders(event),
                    body: JSON.stringify({ revoked: false, error: 'Device not found' })
                };
            }
            const { error: updErr } = await sb
                .from('forge_trusted_devices')
                .update({ trust_status: 'REVOKED', updated_at: new Date().toISOString() })
                .eq('id', deviceId)
                .eq('user_id', userId);
            if (updErr) throw updErr;

            await logAuditEvent(rateKey, userId, 'DEVICE_REVOKED');
            const isCurrent = existingSession?.fpHash && target.visitor_id_hash === existingSession.fpHash;
            return {
                statusCode: 200,
                headers: makeHeaders(event, isCurrent ? clearSessionCookie(event) : null),
                body: JSON.stringify({ revoked: true, currentDeviceRevoked: Boolean(isCurrent) })
            };
        } catch (e) {
            return {
                statusCode: 503,
                headers: makeHeaders(event),
                body: JSON.stringify({ revoked: false, error: e.message })
            };
        }
    }

    return {
        statusCode: 404,
        headers: makeHeaders(event),
        body: JSON.stringify({ error: `Unknown security action: ${action}` })
    };
};

// Export internal helpers for isolated unit testing
exports._internals = {
    timingSafePinMatch,
    signSessionToken,
    verifySessionToken,
    hmacHex,
    _rateLimitStore,
    COOKIE_NAME,
    MAX_FAILED_ATTEMPTS
};
