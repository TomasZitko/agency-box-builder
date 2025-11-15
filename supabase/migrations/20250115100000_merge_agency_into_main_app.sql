-- =====================================================
-- MERGE MIGRATION: Agency Module → Main App
-- =====================================================
-- This migration merges the Agency Module into an existing B2C website builder
-- CRITICAL: This is an ALTER-based migration that preserves existing data
-- =====================================================

-- =====================================================
-- STEP 1: Import Agency Module Tables
-- =====================================================

-- Extensions (if not already enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- TABLE: agencies
-- Stores the main agency records
CREATE TABLE IF NOT EXISTS public.agencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    branding_config JSONB DEFAULT '{}'::jsonb,
    stripe_connect_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agencies_stripe_connect_id ON public.agencies(stripe_connect_id);

-- TABLE: clients
-- Stores clients belonging to an agency
CREATE TABLE IF NOT EXISTS public.clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_agency_id ON public.clients(agency_id);
CREATE INDEX IF NOT EXISTS idx_clients_email ON public.clients(email);

-- TABLE: agency_members
-- Links auth.users to agencies with roles
CREATE TABLE IF NOT EXISTS public.agency_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(agency_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_agency_members_agency_id ON public.agency_members(agency_id);
CREATE INDEX IF NOT EXISTS idx_agency_members_user_id ON public.agency_members(user_id);
CREATE INDEX IF NOT EXISTS idx_agency_members_role ON public.agency_members(role);

-- TABLE: agency_projects
-- Represents websites generated for agency clients
CREATE TABLE IF NOT EXISTS public.agency_projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    ai_prompt TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'generating', 'live', 'failed')) DEFAULT 'pending',
    storage_path TEXT,
    generated_url TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agency_projects_agency_id ON public.agency_projects(agency_id);
CREATE INDEX IF NOT EXISTS idx_agency_projects_client_id ON public.agency_projects(client_id);
CREATE INDEX IF NOT EXISTS idx_agency_projects_status ON public.agency_projects(status);

-- =====================================================
-- STEP 2: Refactor Main App's 'websites' Table
-- =====================================================
-- CRITICAL: Add nullable foreign keys to support both B2C (user) and Agency contexts
-- This preserves all existing user data while enabling agency functionality

-- Add agency_id and client_id columns (nullable)
ALTER TABLE public.websites
ADD COLUMN IF NOT EXISTS agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_websites_agency_id ON public.websites(agency_id);
CREATE INDEX IF NOT EXISTS idx_websites_client_id ON public.websites(client_id);

-- Add a check constraint to ensure either user_id OR (agency_id + client_id) is present
-- This ensures data integrity for both B2C and Agency use cases
ALTER TABLE public.websites
ADD CONSTRAINT IF NOT EXISTS check_websites_ownership
CHECK (
    (user_id IS NOT NULL AND agency_id IS NULL AND client_id IS NULL) OR
    (user_id IS NULL AND agency_id IS NOT NULL AND client_id IS NOT NULL)
);

-- Add a computed column to identify the context type (optional, for easy querying)
ALTER TABLE public.websites
ADD COLUMN IF NOT EXISTS context_type TEXT GENERATED ALWAYS AS (
    CASE
        WHEN user_id IS NOT NULL THEN 'b2c'
        WHEN agency_id IS NOT NULL THEN 'agency'
        ELSE 'unknown'
    END
) STORED;

CREATE INDEX IF NOT EXISTS idx_websites_context_type ON public.websites(context_type);

-- =====================================================
-- STEP 3: Add 'role' Column to auth.users (if not exists)
-- =====================================================
-- This supports middleware routing based on user type
-- Note: Supabase stores this in raw_user_meta_data by default,
-- but we'll add a helper function to extract it easily

-- No ALTER needed for auth.users (managed by Supabase)
-- Instead, we'll rely on user metadata: raw_user_meta_data->>'role'

-- =====================================================
-- STEP 4: Import Helper Functions from Agency Module
-- =====================================================

-- FUNCTION: get_agency_id()
-- Extracts agency_id from JWT or database lookup
CREATE OR REPLACE FUNCTION public.get_agency_id()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    agency_id UUID;
BEGIN
    -- First, try to get agency_id from JWT claims
    agency_id := (current_setting('request.jwt.claims', true)::jsonb->>'agency_id')::uuid;

    -- If not in JWT, look up from agency_members table
    IF agency_id IS NULL THEN
        SELECT am.agency_id INTO agency_id
        FROM public.agency_members am
        WHERE am.user_id = auth.uid()
        LIMIT 1;
    END IF;

    RETURN agency_id;
END;
$$;

-- FUNCTION: get_user_role()
-- Gets the user's role in their agency
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_role TEXT;
BEGIN
    SELECT am.role INTO user_role
    FROM public.agency_members am
    WHERE am.user_id = auth.uid()
    AND am.agency_id = public.get_agency_id()
    LIMIT 1;

    RETURN user_role;
END;
$$;

-- FUNCTION: get_user_type()
-- NEW FUNCTION: Determines if user is 'agency' or 'user' (B2C)
CREATE OR REPLACE FUNCTION public.get_user_type()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_type TEXT;
BEGIN
    -- Check if user has an agency_id in metadata or agency_members
    IF public.get_agency_id() IS NOT NULL THEN
        RETURN 'agency';
    ELSE
        RETURN 'user';
    END IF;
END;
$$;

-- FUNCTION: complete_project_generation()
-- Updates project status after AI generation
CREATE OR REPLACE FUNCTION public.complete_project_generation(
    p_project_id UUID,
    p_status TEXT,
    p_generated_url TEXT DEFAULT NULL,
    p_storage_path TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL
)
RETURNS public.agency_projects
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    updated_project public.agency_projects;
BEGIN
    UPDATE public.agency_projects
    SET
        status = p_status,
        generated_url = COALESCE(p_generated_url, generated_url),
        storage_path = COALESCE(p_storage_path, storage_path),
        metadata = COALESCE(p_metadata, metadata),
        updated_at = NOW()
    WHERE id = p_project_id
    RETURNING * INTO updated_project;

    RETURN updated_project;
END;
$$;

-- =====================================================
-- STEP 5: Enable RLS on New Tables
-- =====================================================

ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_projects ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- STEP 6: RLS Policies for Agency Tables
-- =====================================================

-- POLICIES: agencies
CREATE POLICY "Users can view their own agency"
    ON public.agencies
    FOR SELECT
    USING (id = public.get_agency_id());

CREATE POLICY "Agency admins can update their agency"
    ON public.agencies
    FOR UPDATE
    USING (
        id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

CREATE POLICY "Allow insert for new agencies"
    ON public.agencies
    FOR INSERT
    WITH CHECK (true);

-- POLICIES: clients
CREATE POLICY "Agency members can view their clients"
    ON public.clients
    FOR SELECT
    USING (agency_id = public.get_agency_id());

CREATE POLICY "Agency members can create clients"
    ON public.clients
    FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

CREATE POLICY "Agency admins can update clients"
    ON public.clients
    FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

CREATE POLICY "Agency admins can delete clients"
    ON public.clients
    FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- POLICIES: agency_members
CREATE POLICY "Agency members can view their team"
    ON public.agency_members
    FOR SELECT
    USING (agency_id = public.get_agency_id());

CREATE POLICY "Agency admins can insert team members"
    ON public.agency_members
    FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

CREATE POLICY "Agency admins can update team members"
    ON public.agency_members
    FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

CREATE POLICY "Agency admins can delete team members"
    ON public.agency_members
    FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

CREATE POLICY "Allow insert for initial agency member"
    ON public.agency_members
    FOR INSERT
    WITH CHECK (true);

-- POLICIES: agency_projects
CREATE POLICY "Agency members can view their projects"
    ON public.agency_projects
    FOR SELECT
    USING (agency_id = public.get_agency_id());

CREATE POLICY "Agency members can create projects"
    ON public.agency_projects
    FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

CREATE POLICY "Agency members can update projects"
    ON public.agency_projects
    FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

CREATE POLICY "Agency admins can delete projects"
    ON public.agency_projects
    FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- =====================================================
-- STEP 7: Update RLS Policies for 'websites' Table
-- =====================================================
-- Modify existing policies to support both B2C and Agency contexts

-- Drop existing policies (assuming standard naming)
DROP POLICY IF EXISTS "Users can view their own websites" ON public.websites;
DROP POLICY IF EXISTS "Users can create websites" ON public.websites;
DROP POLICY IF EXISTS "Users can update their websites" ON public.websites;
DROP POLICY IF EXISTS "Users can delete their websites" ON public.websites;

-- NEW UNIFIED POLICIES for websites table
-- B2C users can view their own websites
-- Agency members can view websites for their agency's clients
CREATE POLICY "Users and agencies can view websites"
    ON public.websites
    FOR SELECT
    USING (
        -- B2C context: user owns the website
        (user_id = auth.uid() AND context_type = 'b2c')
        OR
        -- Agency context: website belongs to user's agency
        (agency_id = public.get_agency_id() AND context_type = 'agency')
    );

-- B2C users can create websites
-- Agency members can create websites for their clients
CREATE POLICY "Users and agencies can create websites"
    ON public.websites
    FOR INSERT
    WITH CHECK (
        -- B2C context: user creates for themselves
        (user_id = auth.uid() AND agency_id IS NULL AND client_id IS NULL)
        OR
        -- Agency context: member/admin creates for a client
        (
            agency_id = public.get_agency_id()
            AND client_id IS NOT NULL
            AND public.get_user_role() IN ('admin', 'member')
        )
    );

-- B2C users can update their websites
-- Agency members can update their agency's websites
CREATE POLICY "Users and agencies can update websites"
    ON public.websites
    FOR UPDATE
    USING (
        -- B2C context: user owns the website
        (user_id = auth.uid() AND context_type = 'b2c')
        OR
        -- Agency context: member/admin can update agency websites
        (
            agency_id = public.get_agency_id()
            AND context_type = 'agency'
            AND public.get_user_role() IN ('admin', 'member')
        )
    );

-- B2C users can delete their websites
-- Agency admins can delete their agency's websites
CREATE POLICY "Users and agencies can delete websites"
    ON public.websites
    FOR DELETE
    USING (
        -- B2C context: user owns the website
        (user_id = auth.uid() AND context_type = 'b2c')
        OR
        -- Agency context: only admins can delete
        (
            agency_id = public.get_agency_id()
            AND context_type = 'agency'
            AND public.get_user_role() = 'admin'
        )
    );

-- =====================================================
-- STEP 8: Triggers for Agency Module
-- =====================================================

-- TRIGGER: Auto-create agency on user signup (if metadata indicates agency type)
CREATE OR REPLACE FUNCTION public.handle_new_agency_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_agency_id UUID;
    agency_name TEXT;
BEGIN
    -- Check if user metadata indicates this is an agency signup
    IF NEW.raw_user_meta_data->>'type' = 'agency' THEN
        -- Extract agency name from metadata, or use email as fallback
        agency_name := COALESCE(
            NEW.raw_user_meta_data->>'agency_name',
            split_part(NEW.email, '@', 1) || '''s Agency'
        );

        -- Create the agency
        INSERT INTO public.agencies (name, branding_config)
        VALUES (
            agency_name,
            COALESCE(NEW.raw_user_meta_data->'branding_config', '{}'::jsonb)
        )
        RETURNING id INTO new_agency_id;

        -- Link the user to the agency as an admin
        INSERT INTO public.agency_members (agency_id, user_id, role)
        VALUES (new_agency_id, NEW.id, 'admin');

        RAISE NOTICE 'Created agency % for user %', new_agency_id, NEW.id;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_agency ON auth.users;
CREATE TRIGGER on_auth_user_created_agency
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_agency_user();

-- TRIGGER: Fire notification on project creation for AI generation
CREATE OR REPLACE FUNCTION public.handle_new_project()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Only trigger for pending projects
    IF NEW.status = 'pending' THEN
        -- Update status to 'generating'
        NEW.status := 'generating';

        -- Notify the AI generation edge function
        PERFORM pg_notify(
            'project_generation',
            json_build_object(
                'project_id', NEW.id,
                'agency_id', NEW.agency_id,
                'client_id', NEW.client_id,
                'ai_prompt', NEW.ai_prompt
            )::text
        );

        RAISE NOTICE 'Project generation triggered for project %', NEW.id;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_project_created ON public.agency_projects;
CREATE TRIGGER on_project_created
    BEFORE INSERT ON public.agency_projects
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_project();

-- TRIGGER: Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER set_updated_at_agencies
    BEFORE UPDATE ON public.agencies
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_clients
    BEFORE UPDATE ON public.clients
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_agency_members
    BEFORE UPDATE ON public.agency_members
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_agency_projects
    BEFORE UPDATE ON public.agency_projects
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================
-- STEP 9: Grant Permissions
-- =====================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.agencies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agency_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agency_projects TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_agency_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_type() TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_project_generation(UUID, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

-- =====================================================
-- STEP 10: Data Migration Notes
-- =====================================================

-- IMPORTANT: Existing 'websites' data is PRESERVED
-- All existing records will have:
--   - user_id: (existing value)
--   - agency_id: NULL
--   - client_id: NULL
--   - context_type: 'b2c'

-- To migrate a B2C website to an agency:
-- UPDATE public.websites
-- SET
--   user_id = NULL,
--   agency_id = 'agency-uuid-here',
--   client_id = 'client-uuid-here'
-- WHERE id = 'website-uuid-here';

-- =====================================================
-- END OF MERGE MIGRATION
-- =====================================================

-- Success message
DO $$
BEGIN
    RAISE NOTICE '✅ Agency Module successfully merged into Main App!';
    RAISE NOTICE 'Next steps:';
    RAISE NOTICE '1. Update frontend middleware.ts for role-based routing';
    RAISE NOTICE '2. Create /app/agency/* dashboard pages';
    RAISE NOTICE '3. Connect AI generation edge function to real AI engine';
    RAISE NOTICE '4. Test agency signup flow with metadata: { type: "agency" }';
END $$;
