-- =====================================================
-- AGENCY MANAGEMENT MODULE - DATABASE SCHEMA
-- =====================================================
-- This is a standalone module for multi-tenant agency management
-- Creates tables: agencies, clients, agency_members, agency_projects
-- Includes RLS policies and automated triggers

-- =====================================================
-- EXTENSIONS
-- =====================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- TABLE: agencies
-- =====================================================
-- Stores the main agency records
CREATE TABLE IF NOT EXISTS public.agencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    branding_config JSONB DEFAULT '{}'::jsonb,
    stripe_connect_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_agencies_stripe_connect_id ON public.agencies(stripe_connect_id);

-- =====================================================
-- TABLE: clients
-- =====================================================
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

-- Indexes
CREATE INDEX IF NOT EXISTS idx_clients_agency_id ON public.clients(agency_id);
CREATE INDEX IF NOT EXISTS idx_clients_email ON public.clients(email);

-- =====================================================
-- TABLE: agency_members
-- =====================================================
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

-- Indexes
CREATE INDEX IF NOT EXISTS idx_agency_members_agency_id ON public.agency_members(agency_id);
CREATE INDEX IF NOT EXISTS idx_agency_members_user_id ON public.agency_members(user_id);
CREATE INDEX IF NOT EXISTS idx_agency_members_role ON public.agency_members(role);

-- =====================================================
-- TABLE: agency_projects
-- =====================================================
-- Represents websites generated for clients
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

-- Indexes
CREATE INDEX IF NOT EXISTS idx_agency_projects_agency_id ON public.agency_projects(agency_id);
CREATE INDEX IF NOT EXISTS idx_agency_projects_client_id ON public.agency_projects(client_id);
CREATE INDEX IF NOT EXISTS idx_agency_projects_status ON public.agency_projects(status);

-- =====================================================
-- HELPER FUNCTION: get_agency_id()
-- =====================================================
-- Extracts agency_id from JWT metadata
-- Usage: Can be used in RLS policies to get current user's agency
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

-- =====================================================
-- HELPER FUNCTION: get_user_role()
-- =====================================================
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

-- =====================================================
-- ENABLE ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_projects ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS POLICIES: agencies
-- =====================================================
-- Policy: Agency admins and members can view their own agency
CREATE POLICY "Users can view their own agency"
    ON public.agencies
    FOR SELECT
    USING (id = public.get_agency_id());

-- Policy: Agency admins can update their agency
CREATE POLICY "Agency admins can update their agency"
    ON public.agencies
    FOR UPDATE
    USING (
        id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- Policy: Allow insert for new agencies (triggered by auth.users insert)
CREATE POLICY "Allow insert for new agencies"
    ON public.agencies
    FOR INSERT
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES: clients
-- =====================================================
-- Policy: Agency members can view all clients in their agency
CREATE POLICY "Agency members can view their clients"
    ON public.clients
    FOR SELECT
    USING (agency_id = public.get_agency_id());

-- Policy: Agency admins and members can create clients
CREATE POLICY "Agency members can create clients"
    ON public.clients
    FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

-- Policy: Agency admins can update clients
CREATE POLICY "Agency admins can update clients"
    ON public.clients
    FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- Policy: Agency admins can delete clients
CREATE POLICY "Agency admins can delete clients"
    ON public.clients
    FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- =====================================================
-- RLS POLICIES: agency_members
-- =====================================================
-- Policy: Agency members can view all members in their agency
CREATE POLICY "Agency members can view their team"
    ON public.agency_members
    FOR SELECT
    USING (agency_id = public.get_agency_id());

-- Policy: Agency admins can manage team members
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

-- Policy: Allow insert for initial agency member (triggered by auth.users insert)
CREATE POLICY "Allow insert for initial agency member"
    ON public.agency_members
    FOR INSERT
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES: agency_projects
-- =====================================================
-- Policy: Agency members can view all projects in their agency
CREATE POLICY "Agency members can view their projects"
    ON public.agency_projects
    FOR SELECT
    USING (agency_id = public.get_agency_id());

-- Policy: Agency members can create projects
CREATE POLICY "Agency members can create projects"
    ON public.agency_projects
    FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

-- Policy: Agency admins and members can update projects
CREATE POLICY "Agency members can update projects"
    ON public.agency_projects
    FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

-- Policy: Agency admins can delete projects
CREATE POLICY "Agency admins can delete projects"
    ON public.agency_projects
    FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- =====================================================
-- TRIGGER FUNCTION: Auto-create agency on user signup
-- =====================================================
-- When a user signs up with metadata type: 'agency',
-- automatically create their agency record and link them as admin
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

        -- Log the creation
        RAISE NOTICE 'Created agency % for user %', new_agency_id, NEW.id;
    END IF;

    RETURN NEW;
END;
$$;

-- Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created_agency ON auth.users;
CREATE TRIGGER on_auth_user_created_agency
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_agency_user();

-- =====================================================
-- TRIGGER FUNCTION: Fire webhook on project creation
-- =====================================================
-- When a project is created with status 'pending',
-- trigger the AI generation process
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

        -- In a real implementation, you would:
        -- 1. Insert into pgmq queue
        -- 2. Or call pg_net to fire a webhook
        -- For now, we'll use NOTIFY to signal the edge function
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

-- Create the trigger
DROP TRIGGER IF EXISTS on_project_created ON public.agency_projects;
CREATE TRIGGER on_project_created
    BEFORE INSERT ON public.agency_projects
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_project();

-- =====================================================
-- UPDATED_AT TRIGGER FUNCTION
-- =====================================================
-- Generic function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Apply updated_at triggers to all tables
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
-- HELPER FUNCTION: Process Project Generation (for edge function)
-- =====================================================
-- This function can be called by the edge function to update project status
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
-- GRANT PERMISSIONS
-- =====================================================
-- Grant usage on schema
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Grant permissions on tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agencies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agency_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agency_projects TO authenticated;

-- Grant execute on functions
GRANT EXECUTE ON FUNCTION public.get_agency_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_project_generation(UUID, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

-- =====================================================
-- END OF SCHEMA
-- =====================================================
