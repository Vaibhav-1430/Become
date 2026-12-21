-- ==============================================================================
-- FORGE — DEVICE FINGERPRINT + PIN SECURITY GATE
-- Migration: 20261222000000_forge_security_gate.sql
-- Targets: Supabase PostgreSQL with Strict Row Level Security (RLS)
-- ==============================================================================

-- 1. TRUSTED DEVICES TABLE
-- Stores HMAC-hashed FingerprintJS visitorIds associated with authenticated users.
-- Raw visitorIds are never stored; raw PINs are NEVER stored anywhere in the DB.
CREATE TABLE IF NOT EXISTS public.forge_trusted_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    visitor_id_hash TEXT NOT NULL,
    device_label TEXT NOT NULL DEFAULT 'Unknown Browser',
    trust_status TEXT NOT NULL DEFAULT 'TRUSTED' CHECK (trust_status IN ('TRUSTED', 'REVOKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_user_agent TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_forge_trusted_device UNIQUE (user_id, visitor_id_hash)
);

CREATE INDEX IF NOT EXISTS idx_forge_trusted_devices_user
    ON public.forge_trusted_devices(user_id, trust_status);

ALTER TABLE public.forge_trusted_devices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "forge_trusted_devices_select_own" ON public.forge_trusted_devices;
CREATE POLICY "forge_trusted_devices_select_own" ON public.forge_trusted_devices
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "forge_trusted_devices_insert_own" ON public.forge_trusted_devices;
CREATE POLICY "forge_trusted_devices_insert_own" ON public.forge_trusted_devices
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "forge_trusted_devices_update_own" ON public.forge_trusted_devices;
CREATE POLICY "forge_trusted_devices_update_own" ON public.forge_trusted_devices
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "forge_trusted_devices_delete_own" ON public.forge_trusted_devices;
CREATE POLICY "forge_trusted_devices_delete_own" ON public.forge_trusted_devices
    FOR DELETE
    USING (auth.uid() = user_id);

-- 2. SECURITY AUDIT & RATE LIMIT LOG (NO PINs OR SECRETS EVER LOGGED)
CREATE TABLE IF NOT EXISTS public.forge_security_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_key TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN (
        'PIN_FAILED',
        'PIN_VERIFIED',
        'DEVICE_ENROLLED',
        'DEVICE_REVOKED',
        'SESSION_LOCKED',
        'COMEBACK_UNLOCKED',
        'FINGERPRINT_MISMATCH',
        'LOCKOUT'
    )),
    failed_count INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_forge_security_audit_rate
    ON public.forge_security_audit(rate_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forge_security_audit_user
    ON public.forge_security_audit(user_id, created_at DESC);

ALTER TABLE public.forge_security_audit ENABLE ROW LEVEL SECURITY;

-- Authenticated users can only view their own audit records.
-- Writes are performed server-side by the Netlify function using SUPABASE_SERVICE_ROLE_KEY.
DROP POLICY IF EXISTS "forge_security_audit_select_own" ON public.forge_security_audit;
CREATE POLICY "forge_security_audit_select_own" ON public.forge_security_audit
    FOR SELECT
    USING (auth.uid() = user_id);
