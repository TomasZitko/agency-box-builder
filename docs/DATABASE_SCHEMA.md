# 🗄️ DATABASE SCHEMA DOCUMENTATION

**Document Version:** 1.0
**Last Updated:** 2025-01-15
**Database:** PostgreSQL 15 (Supabase)
**Migration File:** `supabase/migrations/20250115000000_agency_module_schema.sql`

---

## 📊 ENTITY-RELATIONSHIP DIAGRAM

```mermaid
erDiagram
    AUTH_USERS ||--o{ AGENCY_MEMBERS : "belongs to"
    AGENCIES ||--o{ AGENCY_MEMBERS : "has many"
    AGENCIES ||--o{ CLIENTS : "owns"
    AGENCIES ||--o{ AGENCY_PROJECTS : "manages"
    CLIENTS ||--o{ AGENCY_PROJECTS : "has many"

    AUTH_USERS {
        uuid id PK
        string email
        jsonb raw_user_meta_data
        timestamptz created_at
    }

    AGENCIES {
        uuid id PK
        text name
        jsonb branding_config
        text stripe_connect_id
        timestamptz created_at
        timestamptz updated_at
    }

    AGENCY_MEMBERS {
        uuid id PK
        uuid agency_id FK
        uuid user_id FK
        text role "admin|member|viewer"
        timestamptz created_at
        timestamptz updated_at
    }

    CLIENTS {
        uuid id PK
        uuid agency_id FK
        text name
        text email
        jsonb metadata
        timestamptz created_at
        timestamptz updated_at
    }

    AGENCY_PROJECTS {
        uuid id PK
        uuid client_id FK
        uuid agency_id FK
        text ai_prompt
        text status "pending|generating|live|failed"
        text storage_path
        text generated_url
        jsonb metadata
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 🏗️ TABLE SPECIFICATIONS

### 1. `agencies` - Tenant/Agency Records

**Purpose:** Core multi-tenant table. Each row represents an agency that manages clients and projects.

#### Schema
```sql
CREATE TABLE public.agencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    branding_config JSONB DEFAULT '{}'::jsonb,
    stripe_connect_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### Columns

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `name` | TEXT | NO | - | Agency name (e.g., "Acme Digital Agency") |
| `branding_config` | JSONB | NO | `{}` | Custom branding settings (logo, colors, domain) |
| `stripe_connect_id` | TEXT | YES | NULL | Stripe Connect account ID for payments |
| `created_at` | TIMESTAMPTZ | NO | NOW() | Record creation timestamp |
| `updated_at` | TIMESTAMPTZ | NO | NOW() | Last update timestamp (auto-updated via trigger) |

#### Indexes
```sql
CREATE INDEX idx_agencies_stripe_connect_id ON public.agencies(stripe_connect_id);
```

#### Branding Config Structure
```typescript
interface BrandingConfig {
  logo_url?: string
  primary_color?: string      // Hex color (e.g., "#0066CC")
  secondary_color?: string    // Hex color
  company_website?: string
  custom_domain?: string      // For white-label deployments
  email_from_name?: string
  email_from_address?: string
  footer_text?: string
}
```

**Example:**
```json
{
  "logo_url": "https://cdn.example.com/logos/agency-logo.png",
  "primary_color": "#0066CC",
  "secondary_color": "#FF5733",
  "company_website": "https://acmeagency.com",
  "custom_domain": "builder.acmeagency.com",
  "email_from_name": "Acme Team",
  "email_from_address": "noreply@acmeagency.com",
  "footer_text": "© 2025 Acme Digital Agency. All rights reserved."
}
```

#### Row-Level Security (RLS)
```sql
-- Users can view their own agency
CREATE POLICY "agency_members_can_view_own_agency"
    ON public.agencies FOR SELECT
    USING (id = public.get_agency_id());

-- Only admins can update agency settings
CREATE POLICY "agency_admins_can_update"
    ON public.agencies FOR UPDATE
    USING (
        id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- Insert allowed (for trigger automation)
CREATE POLICY "allow_insert_for_triggers"
    ON public.agencies FOR INSERT
    WITH CHECK (true);
```

#### Triggers
```sql
-- Auto-update updated_at timestamp
CREATE TRIGGER set_updated_at_agencies
    BEFORE UPDATE ON public.agencies
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
```

---

### 2. `agency_members` - Team Membership & Roles

**Purpose:** Links users to agencies with role-based access control (RBAC). Implements many-to-many relationship between `auth.users` and `agencies`.

#### Schema
```sql
CREATE TABLE public.agency_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agency_id, user_id)
);
```

#### Columns

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | PK | Primary key |
| `agency_id` | UUID | NO | - | FK → `agencies.id` | Agency reference |
| `user_id` | UUID | NO | - | FK → `auth.users.id` | User reference |
| `role` | TEXT | NO | - | CHECK: admin/member/viewer | User's role in this agency |
| `created_at` | TIMESTAMPTZ | NO | NOW() | - | When user joined agency |
| `updated_at` | TIMESTAMPTZ | NO | NOW() | - | Last role change timestamp |

**Unique Constraint:** User can only be a member of an agency once (one role per agency)

#### Indexes
```sql
CREATE INDEX idx_agency_members_agency_id ON public.agency_members(agency_id);
CREATE INDEX idx_agency_members_user_id ON public.agency_members(user_id);
CREATE INDEX idx_agency_members_role ON public.agency_members(role);
```

#### Role Definitions

| Role | Permissions | Use Case |
|------|-------------|----------|
| **admin** | Full CRUD on all resources, manage team, update agency settings | Agency owner, managers |
| **member** | Create/update clients and projects, view team | Developers, project managers |
| **viewer** | Read-only access to all data | Contractors, auditors, clients |

#### Row-Level Security (RLS)
```sql
-- All members can view team
CREATE POLICY "agency_members_can_view_team"
    ON public.agency_members FOR SELECT
    USING (agency_id = public.get_agency_id());

-- Only admins can add members
CREATE POLICY "agency_admins_can_add_members"
    ON public.agency_members FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- Only admins can update roles
CREATE POLICY "agency_admins_can_update_roles"
    ON public.agency_members FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- Only admins can remove members
CREATE POLICY "agency_admins_can_remove_members"
    ON public.agency_members FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );
```

#### Triggers
```sql
CREATE TRIGGER set_updated_at_agency_members
    BEFORE UPDATE ON public.agency_members
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
```

---

### 3. `clients` - Customer/Client Records

**Purpose:** Stores information about an agency's clients (customers who need websites built).

#### Schema
```sql
CREATE TABLE public.clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### Columns

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `agency_id` | UUID | NO | - | Agency that owns this client |
| `name` | TEXT | NO | - | Client's full name or company name |
| `email` | TEXT | NO | - | Client's primary email address |
| `metadata` | JSONB | NO | `{}` | Flexible storage for additional client info |
| `created_at` | TIMESTAMPTZ | NO | NOW() | When client was added |
| `updated_at` | TIMESTAMPTZ | NO | NOW() | Last modification timestamp |

#### Indexes
```sql
CREATE INDEX idx_clients_agency_id ON public.clients(agency_id);
CREATE INDEX idx_clients_email ON public.clients(email);
```

#### Metadata Structure
```typescript
interface ClientMetadata {
  phone?: string
  company?: string
  industry?: string
  website?: string
  address?: {
    street?: string
    city?: string
    state?: string
    zip?: string
    country?: string
  }
  notes?: string
  timezone?: string
  preferred_contact_method?: 'email' | 'phone' | 'slack'
  slack_channel_id?: string
  custom_fields?: Record<string, any>
}
```

**Example:**
```json
{
  "phone": "+1-555-0123",
  "company": "Acme Corporation",
  "industry": "Technology",
  "website": "https://acmecorp.com",
  "address": {
    "city": "San Francisco",
    "state": "CA",
    "country": "USA"
  },
  "notes": "VIP client - priority support required",
  "timezone": "America/Los_Angeles",
  "preferred_contact_method": "email",
  "custom_fields": {
    "account_manager": "john@agency.com",
    "contract_value": 50000,
    "renewal_date": "2025-12-31"
  }
}
```

#### Row-Level Security (RLS)
```sql
-- All members can view clients
CREATE POLICY "agency_members_can_view_clients"
    ON public.clients FOR SELECT
    USING (agency_id = public.get_agency_id());

-- Admins and members can create clients
CREATE POLICY "agency_members_can_create_clients"
    ON public.clients FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

-- Only admins can update clients
CREATE POLICY "agency_admins_can_update_clients"
    ON public.clients FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );

-- Only admins can delete clients
CREATE POLICY "agency_admins_can_delete_clients"
    ON public.clients FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );
```

#### Triggers
```sql
CREATE TRIGGER set_updated_at_clients
    BEFORE UPDATE ON public.clients
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
```

---

### 4. `agency_projects` - Website Generation Projects

**Purpose:** Tracks AI-powered website generation projects for clients. Each project represents one website being built.

#### Schema
```sql
CREATE TABLE public.agency_projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    ai_prompt TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'generating', 'live', 'failed')) DEFAULT 'pending',
    storage_path TEXT,
    generated_url TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### Columns

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `client_id` | UUID | NO | - | Client this project belongs to |
| `agency_id` | UUID | NO | - | Agency managing this project |
| `ai_prompt` | TEXT | NO | - | User's description for AI generation |
| `status` | TEXT | NO | `'pending'` | Current project status |
| `storage_path` | TEXT | YES | NULL | Path to generated files (e.g., S3/Supabase Storage) |
| `generated_url` | TEXT | YES | NULL | Public URL of the generated website |
| `metadata` | JSONB | NO | `{}` | Additional project info (timings, errors, etc.) |
| `created_at` | TIMESTAMPTZ | NO | NOW() | When project was created |
| `updated_at` | TIMESTAMPTZ | NO | NOW() | Last status change timestamp |

#### Indexes
```sql
CREATE INDEX idx_agency_projects_agency_id ON public.agency_projects(agency_id);
CREATE INDEX idx_agency_projects_client_id ON public.agency_projects(client_id);
CREATE INDEX idx_agency_projects_status ON public.agency_projects(status);
```

#### Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending: Project created
    pending --> generating: Trigger fired
    generating --> live: Generation succeeded
    generating --> failed: Generation errored
    failed --> generating: Retry triggered
    live --> [*]
    failed --> [*]
```

| Status | Description | Next State |
|--------|-------------|------------|
| `pending` | Project created, waiting for processing | → `generating` |
| `generating` | AI is actively generating website (2-120 seconds) | → `live` or `failed` |
| `live` | Website successfully generated and deployed | (terminal) |
| `failed` | Generation failed due to error | → `generating` (retry) or (terminal) |

#### Metadata Structure
```typescript
interface ProjectMetadata {
  // Generation tracking
  generation_started_at?: string        // ISO timestamp
  generation_completed_at?: string      // ISO timestamp
  generation_duration_ms?: number       // Milliseconds
  retry_count?: number                  // Number of retry attempts

  // AI generation details
  ai_model_used?: string                // e.g., "claude-3-sonnet"
  template_used?: string                // e.g., "modern-saas", "e-commerce"
  pages_generated?: string[]            // e.g., ["index.html", "about.html"]

  // Error tracking
  error_message?: string
  error_code?: string
  error_stack?: string

  // Deployment
  deployment_id?: string
  cloudflare_zone_id?: string
  dns_records_created?: string[]

  // Custom metadata
  custom_fields?: Record<string, any>
}
```

**Example:**
```json
{
  "generation_started_at": "2025-01-15T10:00:00Z",
  "generation_completed_at": "2025-01-15T10:02:15Z",
  "generation_duration_ms": 135000,
  "retry_count": 0,
  "ai_model_used": "claude-3-sonnet-20240229",
  "template_used": "modern-saas",
  "pages_generated": [
    "index.html",
    "features.html",
    "pricing.html",
    "contact.html"
  ],
  "deployment_id": "deploy_abc123",
  "custom_fields": {
    "client_approved": true,
    "approval_date": "2025-01-15"
  }
}
```

**Example (Failed Project):**
```json
{
  "generation_started_at": "2025-01-15T11:00:00Z",
  "generation_completed_at": "2025-01-15T11:00:45Z",
  "generation_duration_ms": 45000,
  "retry_count": 1,
  "error_message": "AI service timeout: Request took longer than 60 seconds",
  "error_code": "AI_TIMEOUT",
  "error_stack": "Error: Timeout\n  at generateWebsite (index.ts:42)\n  ..."
}
```

#### Row-Level Security (RLS)
```sql
-- All members can view projects
CREATE POLICY "agency_members_can_view_projects"
    ON public.agency_projects FOR SELECT
    USING (agency_id = public.get_agency_id());

-- Admins and members can create projects
CREATE POLICY "agency_members_can_create_projects"
    ON public.agency_projects FOR INSERT
    WITH CHECK (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

-- Admins and members can update projects
CREATE POLICY "agency_members_can_update_projects"
    ON public.agency_projects FOR UPDATE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() IN ('admin', 'member')
    );

-- Only admins can delete projects
CREATE POLICY "agency_admins_can_delete_projects"
    ON public.agency_projects FOR DELETE
    USING (
        agency_id = public.get_agency_id()
        AND public.get_user_role() = 'admin'
    );
```

#### Triggers
```sql
-- Auto-update timestamp
CREATE TRIGGER set_updated_at_agency_projects
    BEFORE UPDATE ON public.agency_projects
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger AI generation when project created
CREATE TRIGGER on_project_created
    AFTER INSERT ON public.agency_projects
    FOR EACH ROW
    WHEN (NEW.status = 'pending')
    EXECUTE FUNCTION public.handle_new_project();
```

**Trigger Function:** `handle_new_project()`
```sql
CREATE OR REPLACE FUNCTION public.handle_new_project()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Update status to 'generating'
    UPDATE public.agency_projects
    SET status = 'generating',
        metadata = jsonb_set(
            COALESCE(metadata, '{}'::jsonb),
            '{generation_started_at}',
            to_jsonb(NOW()::text)
        )
    WHERE id = NEW.id;

    -- Notify edge function via PostgreSQL LISTEN/NOTIFY
    PERFORM pg_notify(
        'project_generation',
        json_build_object(
            'project_id', NEW.id,
            'client_id', NEW.client_id,
            'agency_id', NEW.agency_id,
            'ai_prompt', NEW.ai_prompt
        )::text
    );

    RETURN NEW;
END;
$$;
```

---

## 🔗 FOREIGN KEY RELATIONSHIPS

### Summary Table

| Child Table | Foreign Key Column | Parent Table | On Delete | Purpose |
|-------------|-------------------|--------------|-----------|---------|
| `agency_members` | `agency_id` | `agencies.id` | CASCADE | Link users to agencies |
| `agency_members` | `user_id` | `auth.users.id` | CASCADE | Reference Supabase auth users |
| `clients` | `agency_id` | `agencies.id` | CASCADE | Agency owns clients |
| `agency_projects` | `agency_id` | `agencies.id` | CASCADE | Agency owns projects |
| `agency_projects` | `client_id` | `clients.id` | CASCADE | Client owns projects |

### Cascade Deletion Behavior

> ⚠️ **CRITICAL:** All foreign keys use `ON DELETE CASCADE`. Deleting an agency will delete all related data!

**Example: Deleting an agency**
```sql
DELETE FROM agencies WHERE id = '...';
```

**Cascades to delete:**
1. All `agency_members` for that agency
2. All `clients` for that agency
3. All `agency_projects` for that agency (via both `agency_id` and `client_id`)

**Safety Check:** Before deleting an agency, verify data:
```sql
-- Check what will be deleted
SELECT
    (SELECT COUNT(*) FROM agency_members WHERE agency_id = '{agency_id}') as members_count,
    (SELECT COUNT(*) FROM clients WHERE agency_id = '{agency_id}') as clients_count,
    (SELECT COUNT(*) FROM agency_projects WHERE agency_id = '{agency_id}') as projects_count;
```

---

## 🔐 ROW-LEVEL SECURITY (RLS) PATTERNS

All tables have RLS enabled:
```sql
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_projects ENABLE ROW LEVEL SECURITY;
```

### Helper Functions for RLS

#### 1. `get_agency_id()` - Get Current User's Agency
```sql
CREATE OR REPLACE FUNCTION public.get_agency_id()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    agency_id UUID;
BEGIN
    -- Try to get from JWT claims first (faster)
    agency_id := (current_setting('request.jwt.claims', true)::jsonb->>'agency_id')::uuid;

    -- Fallback: lookup in agency_members table
    IF agency_id IS NULL THEN
        SELECT am.agency_id INTO agency_id
        FROM public.agency_members am
        WHERE am.user_id = auth.uid()
        LIMIT 1;
    END IF;

    RETURN agency_id;
END;
$$;
```

**Usage in RLS Policies:**
```sql
USING (agency_id = public.get_agency_id())
```

---

#### 2. `get_user_role()` - Get Current User's Role
```sql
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
```

**Usage in RLS Policies:**
```sql
WITH CHECK (public.get_user_role() = 'admin')
```

---

### Policy Naming Convention
- `{table}_can_{action}_{entity}` - e.g., `agency_members_can_view_clients`
- Actions: `view`, `create`, `update`, `delete`
- Entity: `own_agency`, `clients`, `projects`, `team`, etc.

---

## 🔄 DATABASE FUNCTIONS

### 1. `complete_project_generation()` - Update Project After AI Generation

**Purpose:** Called by edge functions to update project status with generation results.

```sql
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
    current_metadata JSONB;
BEGIN
    -- Fetch current metadata
    SELECT metadata INTO current_metadata
    FROM public.agency_projects
    WHERE id = p_project_id;

    -- Merge with new metadata
    IF p_metadata IS NOT NULL THEN
        current_metadata := COALESCE(current_metadata, '{}'::jsonb) || p_metadata;
    END IF;

    -- Add completion timestamp
    current_metadata := jsonb_set(
        current_metadata,
        '{generation_completed_at}',
        to_jsonb(NOW()::text)
    );

    -- Update project
    UPDATE public.agency_projects
    SET
        status = p_status,
        generated_url = COALESCE(p_generated_url, generated_url),
        storage_path = COALESCE(p_storage_path, storage_path),
        metadata = current_metadata,
        updated_at = NOW()
    WHERE id = p_project_id
    RETURNING * INTO updated_project;

    RETURN updated_project;
END;
$$;
```

**Usage (from Edge Function):**
```typescript
// In edge function after AI generation completes
const { data, error } = await supabase.rpc('complete_project_generation', {
  p_project_id: projectId,
  p_status: 'live',
  p_generated_url: 'https://generated-sites.example.com/abc123/index.html',
  p_storage_path: 'websites/abc123/build-20250115',
  p_metadata: {
    ai_model_used: 'claude-3-sonnet',
    template_used: 'modern-saas',
    generation_duration_ms: 135000
  }
})
```

---

### 2. `update_updated_at_column()` - Auto-Update Timestamps

**Purpose:** Trigger function to automatically update `updated_at` column on row updates.

```sql
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;
```

**Applied to All Tables:**
```sql
CREATE TRIGGER set_updated_at_agencies
    BEFORE UPDATE ON public.agencies
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at_agency_members
    BEFORE UPDATE ON public.agency_members
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at_clients
    BEFORE UPDATE ON public.clients
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at_agency_projects
    BEFORE UPDATE ON public.agency_projects
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
```

---

## ⚡ DATABASE TRIGGERS

### 1. `on_auth_user_created_agency` - Auto-Create Agency on Signup

**Purpose:** Automatically create agency and admin membership when a new user signs up with agency metadata.

```sql
CREATE OR REPLACE FUNCTION public.handle_new_agency_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_agency_id UUID;
    agency_name TEXT;
    branding_config JSONB;
BEGIN
    -- Only process if user metadata indicates agency signup
    IF NEW.raw_user_meta_data->>'type' = 'agency' THEN
        -- Extract agency name from metadata
        agency_name := NEW.raw_user_meta_data->>'agency_name';

        -- If no name provided, use email-based default
        IF agency_name IS NULL OR agency_name = '' THEN
            agency_name := split_part(NEW.email, '@', 1) || '''s Agency';
        END IF;

        -- Extract branding config if provided
        branding_config := NEW.raw_user_meta_data->'branding_config';
        IF branding_config IS NULL THEN
            branding_config := '{}'::jsonb;
        END IF;

        -- Create the agency
        INSERT INTO public.agencies (name, branding_config)
        VALUES (agency_name, branding_config)
        RETURNING id INTO new_agency_id;

        -- Create agency_member link with admin role
        INSERT INTO public.agency_members (agency_id, user_id, role)
        VALUES (new_agency_id, NEW.id, 'admin');

        -- Log the creation
        RAISE LOG 'Created agency % for user %', new_agency_id, NEW.id;
    END IF;

    RETURN NEW;
END;
$$;

-- Attach trigger to auth.users table
CREATE TRIGGER on_auth_user_created_agency
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_agency_user();
```

**Signup Example:**
```typescript
await supabase.auth.signUp({
  email: 'owner@agency.com',
  password: 'SecurePass123!',
  options: {
    data: {
      type: 'agency',  // ← Triggers agency creation
      agency_name: 'Digital Solutions Inc',
      branding_config: {
        primary_color: '#0066CC'
      }
    }
  }
})

// Result:
// - User created in auth.users
// - Agency created in agencies table
// - agency_members row created linking user as 'admin'
```

---

## 🔀 FOREIGN KEY STRATEGY FOR MAIN APP MERGE

> ⚠️ **CRITICAL SECTION:** Read this carefully if your Main App has existing tables!

### Scenario 1: Main App Has a `websites` Table

If your Main App already has a `websites` or `projects` table, you'll need to merge it with `agency_projects`.

**Option A: Add Agency Support to Existing Table**

```sql
-- Add agency columns to existing websites table
ALTER TABLE public.websites
ADD COLUMN agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
ADD COLUMN client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL;

-- Make agency_id nullable to support non-agency websites
-- agency_id IS NULL = regular website (not managed by an agency)
-- agency_id IS NOT NULL = agency-managed website

-- Create indexes
CREATE INDEX idx_websites_agency_id ON public.websites(agency_id);
CREATE INDEX idx_websites_client_id ON public.websites(client_id);

-- Update RLS policies to handle both cases
CREATE POLICY "users_can_view_own_websites_or_agency_websites"
    ON public.websites FOR SELECT
    USING (
        (user_id = auth.uid())  -- User owns website
        OR
        (agency_id = public.get_agency_id())  -- Agency owns website
    );
```

**Migration Script:**
```sql
-- Migrate existing agency_projects to websites table
INSERT INTO public.websites (
    agency_id,
    client_id,
    title,
    status,
    url,
    created_at
)
SELECT
    ap.agency_id,
    ap.client_id,
    'Agency Project: ' || c.name,
    ap.status,  -- Map: pending→draft, generating→building, live→published
    ap.generated_url,
    ap.created_at
FROM public.agency_projects ap
JOIN public.clients c ON c.id = ap.client_id;

-- Drop agency_projects table (if fully migrated)
DROP TABLE public.agency_projects;
```

---

**Option B: Keep Separate Tables (Recommended for Clean Separation)**

Keep both `websites` (for regular users) and `agency_projects` (for agencies).

```sql
-- No changes needed to existing websites table

-- agency_projects remains independent

-- Use application logic to determine which table to query:
// In your application code
if (userType === 'agency') {
    // Query agency_projects
    const { data } = await supabase.from('agency_projects').select('*')
} else {
    // Query websites
    const { data } = await supabase.from('websites').select('*')
}
```

---

### Scenario 2: Main App Has a `users` or `profiles` Table

If your Main App has a `profiles` table (common in Supabase apps), you can link it to agencies.

**Option A: Add Agency Reference to Profiles**

```sql
ALTER TABLE public.profiles
ADD COLUMN agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
ADD COLUMN agency_role TEXT CHECK (agency_role IN ('admin', 'member', 'viewer'));

-- Index for faster lookups
CREATE INDEX idx_profiles_agency_id ON public.profiles(agency_id);

-- Sync with agency_members table
-- Option 1: Use profiles as source of truth (migrate agency_members data)
-- Option 2: Keep both tables in sync via triggers
```

**Sync Trigger Example:**
```sql
-- Keep profiles.agency_id in sync with agency_members
CREATE OR REPLACE FUNCTION sync_profile_agency()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        UPDATE public.profiles
        SET agency_id = NEW.agency_id,
            agency_role = NEW.role
        WHERE id = NEW.user_id;
    END IF;

    IF TG_OP = 'DELETE' THEN
        UPDATE public.profiles
        SET agency_id = NULL,
            agency_role = NULL
        WHERE id = OLD.user_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_agency_to_profile
    AFTER INSERT OR UPDATE OR DELETE ON public.agency_members
    FOR EACH ROW
    EXECUTE FUNCTION sync_profile_agency();
```

---

### Scenario 3: Main App Has a `clients` Table

**Conflict Resolution:**

**Option A: Merge Schemas**
```sql
-- Add agency_id to existing clients table
ALTER TABLE public.clients
ADD COLUMN agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL;

-- Update RLS to handle both agency and non-agency clients
CREATE POLICY "users_can_view_relevant_clients"
    ON public.clients FOR SELECT
    USING (
        (user_id = auth.uid())  -- User owns client
        OR
        (agency_id = public.get_agency_id())  -- Agency owns client
    );
```

**Option B: Rename Agency Module Table**
```sql
-- In migration, rename to avoid conflict
CREATE TABLE agency_customers (  -- Instead of clients
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Update all references to use 'agency_customers'
-- Update RLS policies, foreign keys, etc.
```

---

## 📊 PERFORMANCE CONSIDERATIONS

### Index Strategy

All foreign keys have indexes for fast joins:
```sql
-- Agency lookups
CREATE INDEX idx_clients_agency_id ON public.clients(agency_id);
CREATE INDEX idx_agency_projects_agency_id ON public.agency_projects(agency_id);
CREATE INDEX idx_agency_members_agency_id ON public.agency_members(agency_id);

-- User lookups
CREATE INDEX idx_agency_members_user_id ON public.agency_members(user_id);

-- Status filtering
CREATE INDEX idx_agency_projects_status ON public.agency_projects(status);

-- Email searches
CREATE INDEX idx_clients_email ON public.clients(email);

-- Payment integration
CREATE INDEX idx_agencies_stripe_connect_id ON public.agencies(stripe_connect_id);

-- Role-based queries
CREATE INDEX idx_agency_members_role ON public.agency_members(role);
```

### Query Optimization Tips

**Use EXPLAIN ANALYZE for slow queries:**
```sql
EXPLAIN ANALYZE
SELECT p.*, c.name as client_name
FROM agency_projects p
JOIN clients c ON c.id = p.client_id
WHERE p.agency_id = public.get_agency_id()
AND p.status = 'live';
```

**Avoid N+1 Queries - Use Joins:**
```typescript
// ❌ Bad: N+1 queries
const projects = await supabase.from('agency_projects').select('*')
for (const project of projects.data) {
    const client = await supabase.from('clients').select('*').eq('id', project.client_id).single()
}

// ✅ Good: Single query with join
const { data } = await supabase
    .from('agency_projects')
    .select('*, clients(*)')
```

---

## 🧪 TESTING QUERIES

### Verify Schema Installation
```sql
-- Check all tables exist
SELECT tablename FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects');
-- Should return 4 rows

-- Check all indexes
SELECT indexname FROM pg_indexes
WHERE schemaname = 'public'
AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects');

-- Check all triggers
SELECT tgname, tgtype FROM pg_trigger
WHERE tgname LIKE '%agency%';

-- Check RLS enabled
SELECT tablename, rowsecurity FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects');
-- All should have rowsecurity = true
```

### Verify RLS Policies
```sql
-- List all RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects')
ORDER BY tablename, policyname;
```

### Test Multi-Tenancy Isolation
```sql
-- As Agency 1 user, try to access Agency 2's data
-- Should return 0 rows due to RLS
SELECT * FROM clients WHERE agency_id != public.get_agency_id();
```

---

## 📚 RELATED DOCUMENTATION

- **`MERGE_STRATEGY.md`** - Master merge plan
- **`ENV_VARIABLES.md`** - Environment configuration
- **`API_SURFACE.md`** - API endpoints and functions
- **`TYPES_SDK.md`** - TypeScript integration

---

**Migration File Location:** `/supabase/migrations/20250115000000_agency_module_schema.sql`
