/**
 * Automated Security Verification Suite for FORGE Device Fingerprint + PIN Security Gate
 * Exercises the actual netlify/functions/security-gate.js handler in isolation.
 * Reads test PIN from .env (never hardcoded in test source).
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Load .env into process.env for test
const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
        const t = line.trim();
        if (t && !t.startsWith('#') && t.includes('=')) {
            const idx = t.indexOf('=');
            const k = t.slice(0, idx).trim();
            const v = t.slice(idx + 1).trim().replace(/(^["']|["']$)/g, '');
            if (!process.env[k]) process.env[k] = v;
        }
    });
}

// Clear Supabase env vars during pure unit test so we test handler logic cleanly without touching live DB
const REAL_PIN = process.env.FORGE_ACCESS_PIN;
const REAL_SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const REAL_SB_SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const fn = require('../netlify/functions/security-gate.js');
const { _internals } = fn;

function extractCookieValue(setCookieHeader, name) {
    if (!setCookieHeader) return '';
    const m = String(setCookieHeader).match(new RegExp(`${name}=([^;]+)`));
    return m ? decodeURIComponent(m[1]) : '';
}

async function callGate(action, method = 'GET', body = null, headers = {}, query = {}) {
    const res = await fn.handler({
        httpMethod: method,
        headers: {
            'x-forwarded-for': '203.0.113.10',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0',
            ...headers
        },
        queryStringParameters: { action, ...query },
        body: body ? JSON.stringify(body) : '',
        isBase64Encoded: false
    });
    return {
        statusCode: res.statusCode,
        headers: res.headers || {},
        data: JSON.parse(res.body || '{}')
    };
}

let passed = 0;
let failed = 0;
async function test(name, fnTest) {
    try {
        await fnTest();
        passed++;
        console.log(`  PASS: ${name}`);
    } catch (err) {
        failed++;
        console.error(`  FAIL: ${name} -> ${err.message}`);
    }
}

(async () => {
    console.log('\n=== FORGE SECURITY GATE TEST SUITE ===\n');

    await test('S1: Fails closed (503 CONFIG_MISSING) when FORGE_ACCESS_PIN is unset', async () => {
        const saved = process.env.FORGE_ACCESS_PIN;
        delete process.env.FORGE_ACCESS_PIN;
        try {
            const res = await callGate('verify-pin', 'POST', { pin: '0000', visitorId: 'fp_test_visitor_12345' });
            assert.strictEqual(res.statusCode, 503);
            assert.strictEqual(res.data.reason, 'CONFIG_MISSING');
        } finally {
            process.env.FORGE_ACCESS_PIN = saved;
        }
    });

    await test('S2: Rejects empty PIN with 400 INVALID_PIN_FORMAT', async () => {
        const res = await callGate('verify-pin', 'POST', { pin: '', visitorId: 'fp_test_visitor_12345' });
        assert.strictEqual(res.statusCode, 400);
        assert.strictEqual(res.data.reason, 'INVALID_PIN_FORMAT');
    });

    await test('S3: Rejects 5-digit PIN with 400 INVALID_PIN_FORMAT', async () => {
        const res = await callGate('verify-pin', 'POST', { pin: '12345', visitorId: 'fp_test_visitor_12345' });
        assert.strictEqual(res.statusCode, 400);
        assert.strictEqual(res.data.reason, 'INVALID_PIN_FORMAT');
    });

    await test('S4: Rejects non-numeric PIN with 400 INVALID_PIN_FORMAT', async () => {
        const res = await callGate('verify-pin', 'POST', { pin: 'abcd', visitorId: 'fp_test_visitor_12345' });
        assert.strictEqual(res.statusCode, 400);
        assert.strictEqual(res.data.reason, 'INVALID_PIN_FORMAT');
    });

    await test('S5: Rejects wrong PIN with 401 INCORRECT_PIN and decrements attempts', async () => {
        _internals._rateLimitStore.clear();
        const res = await callGate('verify-pin', 'POST', { pin: '9999', visitorId: 'fp_test_visitor_12345' });
        assert.strictEqual(res.statusCode, 401);
        assert.strictEqual(res.data.reason, 'INCORRECT_PIN');
        assert.strictEqual(res.data.remainingAttempts, _internals.MAX_FAILED_ATTEMPTS - 1);
    });

    let validCookieToken = '';
    const testFp = 'fp_official_visitor_abc12345';

    await test('S6: Accepts configured PIN from env & sets HttpOnly SameSite Secure cookie on HTTPS', async () => {
        assert.ok(REAL_PIN && /^\d{4}$/.test(REAL_PIN), 'FORGE_ACCESS_PIN must be set in .env');
        const res = await callGate(
            'verify-pin',
            'POST',
            { pin: REAL_PIN, scope: 'global', visitorId: testFp },
            { 'x-forwarded-proto': 'https' }
        );
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.data.verified, true);
        assert.strictEqual(res.data.unlocked, true);
        assert.strictEqual(res.data.comebackUnlocked, true);
        const setCookie = res.headers['Set-Cookie'] || '';
        assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
        assert.ok(setCookie.includes('SameSite=Lax'), 'Cookie must have SameSite=Lax');
        assert.ok(setCookie.includes('Secure'), 'Cookie must be Secure on HTTPS');
        validCookieToken = extractCookieValue(setCookie, _internals.COOKIE_NAME);
        assert.ok(validCookieToken.includes('.'), 'Signed token must contain payload.signature');
    });

    await test('S7: Valid session cookie + matching fingerprint unlocks global & COMEBACK', async () => {
        const res = await callGate(
            'verify-session',
            'POST',
            { scope: 'comeback', visitorId: testFp },
            { cookie: `${_internals.COOKIE_NAME}=${encodeURIComponent(validCookieToken)}` }
        );
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.data.valid, true);
        assert.strictEqual(res.data.unlocked, true);
        assert.strictEqual(res.data.comebackUnlocked, true);
    });

    await test('S8: Tampered cookie signature is rejected', async () => {
        const tampered = validCookieToken.slice(0, -3) + 'XYZ';
        const res = await callGate(
            'status',
            'GET',
            null,
            { cookie: `${_internals.COOKIE_NAME}=${encodeURIComponent(tampered)}` },
            { visitorId: testFp }
        );
        assert.strictEqual(res.data.unlocked, false);
        assert.strictEqual(res.data.reason, 'NO_SESSION');
    });

    await test('S9: Fingerprint mismatch invalidates session and permits PIN recovery', async () => {
        const res = await callGate(
            'status',
            'GET',
            null,
            { cookie: `${_internals.COOKIE_NAME}=${encodeURIComponent(validCookieToken)}` },
            { visitorId: 'fp_different_browser_99999' }
        );
        assert.strictEqual(res.data.unlocked, false);
        assert.strictEqual(res.data.fingerprintMismatch, true);
        assert.strictEqual(res.data.reason, 'FINGERPRINT_MISMATCH');

        // Recovery with valid PIN on the new fingerprint succeeds
        const rec = await callGate('verify-pin', 'POST', { pin: REAL_PIN, visitorId: 'fp_different_browser_99999' });
        assert.strictEqual(rec.statusCode, 200);
        assert.strictEqual(rec.data.verified, true);
    });

    await test('S10: Fingerprint unavailable (ad blocker / incognito) still permits PIN unlock', async () => {
        const res = await callGate('verify-pin', 'POST', { pin: REAL_PIN, visitorId: '' });
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.data.verified, true);
        assert.strictEqual(res.data.fingerprintAvailable, false);
    });

    await test('S11: Expired global session is rejected', async () => {
        const nowSec = Math.floor(Date.now() / 1000);
        const expired = _internals.signSessionToken({
            v: 1, uid: null, fpHash: _internals.hmacHex(testFp, 'fp'), fpAvailable: true,
            iat: nowSec - 30000, exp: nowSec - 60, cbExp: nowSec - 60
        });
        const res = await callGate(
            'status', 'GET', null,
            { cookie: `${_internals.COOKIE_NAME}=${encodeURIComponent(expired)}` },
            { visitorId: testFp }
        );
        assert.strictEqual(res.data.unlocked, false);
        assert.strictEqual(res.data.reason, 'SESSION_EXPIRED');
    });

    await test('S12: Expired COMEBACK elevated session locks COMEBACK while keeping global unlocked', async () => {
        const nowSec = Math.floor(Date.now() / 1000);
        const halfExpired = _internals.signSessionToken({
            v: 1, uid: null, fpHash: _internals.hmacHex(testFp, 'fp'), fpAvailable: true,
            iat: nowSec - 3600, exp: nowSec + 3600, cbExp: nowSec - 60
        });
        const res = await callGate(
            'verify-session', 'POST', { scope: 'comeback', visitorId: testFp },
            { cookie: `${_internals.COOKIE_NAME}=${encodeURIComponent(halfExpired)}` }
        );
        assert.strictEqual(res.data.unlocked, true);
        assert.strictEqual(res.data.comebackUnlocked, false);
        assert.strictEqual(res.data.valid, false);
        assert.strictEqual(res.data.reason, 'COMEBACK_PIN_REQUIRED');
    });

    await test('S13: Manual lock clears HttpOnly session cookie', async () => {
        const res = await callGate(
            'lock', 'POST', {},
            { cookie: `${_internals.COOKIE_NAME}=${encodeURIComponent(validCookieToken)}` }
        );
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.data.locked, true);
        assert.ok((res.headers['Set-Cookie'] || '').includes('Max-Age=0'), 'Lock must expire cookie immediately');
    });

    await test('S14: Rate limiting locks out after 5 wrong PINs and blocks even correct PIN', async () => {
        _internals._rateLimitStore.clear();
        const ipHdr = { 'x-forwarded-for': '198.51.100.42' };
        for (let i = 1; i < _internals.MAX_FAILED_ATTEMPTS; i++) {
            const r = await callGate('verify-pin', 'POST', { pin: '0000', visitorId: testFp }, ipHdr);
            assert.strictEqual(r.statusCode, 401);
        }
        const lockRes = await callGate('verify-pin', 'POST', { pin: '0000', visitorId: testFp }, ipHdr);
        assert.strictEqual(lockRes.statusCode, 429);
        assert.strictEqual(lockRes.data.reason, 'LOCKED_OUT');
        assert.ok(lockRes.data.retryAfterSeconds > 0);

        const blockedCorrect = await callGate('verify-pin', 'POST', { pin: REAL_PIN, visitorId: testFp }, ipHdr);
        assert.strictEqual(blockedCorrect.statusCode, 429);
        assert.strictEqual(blockedCorrect.data.verified, false);
        _internals._rateLimitStore.clear();
    });

    await test('S15: Devices & revoke-device endpoints require authentication (401)', async () => {
        const dRes = await callGate('devices', 'GET');
        assert.strictEqual(dRes.statusCode, 401);
        const rRes = await callGate('revoke-device', 'POST', { deviceId: 'dev_1' });
        assert.strictEqual(rRes.statusCode, 401);
    });

    await test('S16: PIN never appears in any frontend source file or function source', async () => {
        const filesToCheck = [
            'index.html', 'app.js', 'styles.css', 'js/security-gate.js',
            'js/auth.js', 'js/comeback.js', 'data/config.js', 'netlify/functions/security-gate.js'
        ];
        filesToCheck.forEach(rel => {
            const content = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
            assert.ok(!new RegExp(`\\b${REAL_PIN}\\b`).test(content), `PIN found in ${rel}!`);
        });
    });

    await test('S17: Netlify rewrite without queryStringParameters.action resolves verify-pin from event.path', async () => {
        _internals._rateLimitStore.clear();
        const wrongRes = await fn.handler({
            httpMethod: 'POST',
            path: '/api/security/verify-pin',
            headers: { 'x-forwarded-for': '203.0.113.55', 'x-forwarded-proto': 'https' },
            queryStringParameters: {},
            body: JSON.stringify({ pin: '0000', visitorId: testFp }),
            isBase64Encoded: false
        });
        assert.strictEqual(wrongRes.statusCode, 401);
        assert.strictEqual(JSON.parse(wrongRes.body).reason, 'INCORRECT_PIN');

        const okRes = await fn.handler({
            httpMethod: 'POST',
            path: '/api/security/verify-pin',
            headers: { 'x-forwarded-for': '203.0.113.55', 'x-forwarded-proto': 'https' },
            queryStringParameters: {},
            body: JSON.stringify({ pin: REAL_PIN, visitorId: testFp }),
            isBase64Encoded: false
        });
        assert.strictEqual(okRes.statusCode, 200);
        assert.strictEqual(JSON.parse(okRes.body).verified, true);
    });

    await test('S18: Resolves verify-pin from body.action when query and path lack action', async () => {
        const res = await fn.handler({
            httpMethod: 'POST',
            path: '/.netlify/functions/security-gate',
            headers: { 'x-forwarded-for': '203.0.113.56', 'x-forwarded-proto': 'https' },
            queryStringParameters: {},
            body: JSON.stringify({ action: 'verify-pin', pin: REAL_PIN, visitorId: testFp }),
            isBase64Encoded: false
        });
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(JSON.parse(res.body).verified, true);
    });

    await test('S19: GET /api/security/devices without queryStringParameters resolves devices (401)', async () => {
        const res = await fn.handler({
            httpMethod: 'GET',
            path: '/api/security/devices',
            headers: { 'x-forwarded-for': '203.0.113.57' },
            queryStringParameters: {},
            body: '',
            isBase64Encoded: false
        });
        assert.strictEqual(res.statusCode, 401);
    });

    await test('S20: POST with missing/unknown action returns 400 instead of silently running status', async () => {
        const res = await fn.handler({
            httpMethod: 'POST',
            path: '/.netlify/functions/security-gate',
            headers: { 'x-forwarded-for': '203.0.113.58' },
            queryStringParameters: {},
            body: JSON.stringify({ pin: '0000' }),
            isBase64Encoded: false
        });
        assert.strictEqual(res.statusCode, 400);
    });

    // Restore env
    if (REAL_SB_URL) process.env.NEXT_PUBLIC_SUPABASE_URL = REAL_SB_URL;
    if (REAL_SB_SRK) process.env.SUPABASE_SERVICE_ROLE_KEY = REAL_SB_SRK;

    console.log(`\n=== SECURITY SUMMARY: ${passed} PASSED, ${failed} FAILED ===\n`);
    process.exit(failed > 0 ? 1 : 0);
})();
