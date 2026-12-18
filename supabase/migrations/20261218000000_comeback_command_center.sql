-- ==============================================================================
-- FORGE COMEBACK COMMAND CENTER — DATABASE MIGRATION
-- Migration: 20261218000000_comeback_command_center.sql
-- Targets: Supabase PostgreSQL with Strict Row Level Security (RLS)
-- ==============================================================================

-- 1. COMEBACK COMMAND STATE (Idempotent per-user state snapshot)
-- Stores topics, resources, GATE PYQ/mock records, System Design daily logs,
-- placement tasks/mocks, recovery plans, schedule overrides, and Jan 10 config.
CREATE TABLE IF NOT EXISTS public.comeback_command_state (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    client_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.comeback_command_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "comeback_command_state_isolation" ON public.comeback_command_state;
CREATE POLICY "comeback_command_state_isolation" ON public.comeback_command_state
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 2. COMEBACK STUDY SESSIONS (Actual vs Planned Study Block Timers)
CREATE TABLE IF NOT EXISTS public.comeback_study_sessions (
    uuid_pk UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    date_key DATE NOT NULL,
    block_id TEXT NOT NULL,
    phase_id TEXT NOT NULL,
    day_type TEXT NOT NULL,
    title TEXT NOT NULL,
    planned_minutes INT NOT NULL DEFAULT 0 CHECK (planned_minutes >= 0),
    actual_seconds INT NOT NULL DEFAULT 0 CHECK (actual_seconds >= 0),
    paused_seconds INT NOT NULL DEFAULT 0 CHECK (paused_seconds >= 0),
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    notes TEXT DEFAULT '',
    tasks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_comeback_study_sessions_user_id UNIQUE (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_comeback_sessions_user_date
    ON public.comeback_study_sessions(user_id, date_key DESC);
CREATE INDEX IF NOT EXISTS idx_comeback_sessions_user_block
    ON public.comeback_study_sessions(user_id, block_id);

ALTER TABLE public.comeback_study_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "comeback_study_sessions_isolation" ON public.comeback_study_sessions;
CREATE POLICY "comeback_study_sessions_isolation" ON public.comeback_study_sessions
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 3. Optional Realtime Publication Registration (Safe if publication exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.comeback_command_state;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.comeback_study_sessions;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END;
    END IF;
END $$;
