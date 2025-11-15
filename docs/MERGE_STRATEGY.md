# 🎯 AGENCY MODULE MERGE STRATEGY

**Document Version:** 1.0
**Last Updated:** 2025-01-15
**Module Type:** Supabase Backend (Database + Edge Functions)

---

## 📋 EXECUTIVE SUMMARY

This document provides the **master plan** for merging the standalone Agency Management Module into your Main Application's Supabase project.

**What This Module Provides:**
- ✅ Multi-tenant agency management system
- ✅ Client/customer relationship management
- ✅ AI-powered website generation projects
- ✅ Role-based access control (RBAC)
- ✅ Complete Row-Level Security (RLS) policies
- ✅ Edge functions for serverless AI processing
- ✅ TypeScript type definitions

**Integration Type:** Database Schema + Edge Functions + Types
**Estimated Integration Time:** 4-8 hours (depending on conflicts)
**Risk Level:** Medium (requires careful database migration)

---

## 🗂️ FILE INVENTORY

### ✅ FILES THAT CAN BE COPIED DIRECTLY

These files can be copied to your Main App **without modification**:

| Source Path | Destination Path | Purpose |
|------------|------------------|---------|
| `/src/types/agency.types.ts` | `{MAIN_APP}/src/types/agency.types.ts` | TypeScript type definitions |
| `/examples/client-example.ts` | `{MAIN_APP}/examples/agency-sdk.ts` | SDK usage reference |
| `/examples/example-queries.sql` | `{MAIN_APP}/docs/agency-queries.sql` | Analytics query examples |

**Action Required:** Simple file copy (no changes needed)

---

### ⚠️ FILES REQUIRING MANUAL MERGE

These files contain code that must be **carefully integrated** with existing Main App code:

#### 1. **Database Migration** ❗ HIGH PRIORITY
| File | Type | Action Required |
|------|------|-----------------|
| `/supabase/migrations/20250115000000_agency_module_schema.sql` | SQL | **CREATE NEW MIGRATION** in Main App (see Database Merge Strategy below) |

> ⚠️ **WARNING:** Do NOT blindly copy this migration file. You must create a new timestamped migration in your Main App's `supabase/migrations/` folder with a fresh timestamp.

**Correct Process:**
```bash
# In your Main App directory
cd {MAIN_APP}

# Create new migration with current timestamp
supabase migration new agency_module_integration

# Copy content from agency module migration into the new file
# File will be created at: supabase/migrations/{TIMESTAMP}_agency_module_integration.sql
```

---

#### 2. **Edge Functions**
| File | Type | Action Required |
|------|------|-----------------|
| `/supabase/functions/ai-website-generator/index.ts` | Deno/TypeScript | **COPY FOLDER** to Main App's `supabase/functions/` |
| `/supabase/functions/ai-website-generator/deno.json` | Config | **COPY WITH FOLDER** |

**Correct Process:**
```bash
# Copy entire edge function folder
cp -r supabase/functions/ai-website-generator {MAIN_APP}/supabase/functions/

# Deploy to Main App's Supabase project
cd {MAIN_APP}
supabase functions deploy ai-website-generator
```

---

#### 3. **Environment Variables**
| File | Type | Action Required |
|------|------|-----------------|
| `/.env.example` | Environment Template | **MERGE** agency-specific vars into Main App's `.env` |

**Conflicts Expected:** YES
**See:** `ENV_VARIABLES.md` for complete merge instructions

---

#### 4. **Package Dependencies**
| File | Type | Action Required |
|------|------|-----------------|
| `/package.json` | NPM Config | **ADD** Supabase dependencies to Main App (likely already present) |

**Required Dependency:**
```json
{
  "dependencies": {
    "@supabase/supabase-js": "^2.39.3"
  }
}
```

**Action:** Check if `@supabase/supabase-js` is already in your Main App. If not, run:
```bash
npm install @supabase/supabase-js@^2.39.3
```

---

#### 5. **Supabase Configuration** (Optional)
| File | Type | Action Required |
|------|------|-----------------|
| `/supabase/config.toml` | Supabase Config | **REVIEW** settings; likely no changes needed for Main App |

> 💡 **NOTE:** Your Main App already has `supabase/config.toml`. This file is for reference only to understand local development settings.

---

## 📐 STEP-BY-STEP MERGE ORDER

Follow these steps **in exact order** to minimize conflicts:

### **PHASE 1: PRE-MERGE PREPARATION** ⏱️ ~30 min

#### Step 1.1: Backup Your Main App Database
```bash
# Create a backup of your production database
supabase db dump --project-ref {YOUR_PROJECT_REF} > backup_before_agency_merge.sql

# Also backup locally if using Supabase local
supabase db dump > local_backup.sql
```

> ⚠️ **CRITICAL:** Always create a backup before schema changes!

---

#### Step 1.2: Audit Naming Conflicts
Check if your Main App already has tables/functions with these names:

**Tables to Check:**
- `agencies`
- `clients`
- `agency_members`
- `agency_projects`

**Functions to Check:**
- `get_agency_id()`
- `get_user_role()`
- `complete_project_generation()`
- `handle_new_agency_user()`
- `handle_new_project()`

**How to Check:**
```sql
-- Run in your Main App's Supabase SQL Editor
SELECT tablename FROM pg_tables WHERE schemaname = 'public'
AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects');

SELECT routine_name FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN ('get_agency_id', 'get_user_role', 'complete_project_generation');
```

**If conflicts found:**
1. **Option A:** Rename Agency Module tables (e.g., `agencies` → `agency_tenants`)
2. **Option B:** Rename existing Main App tables
3. **Option C:** Merge schemas (e.g., add `agency_id` column to existing `clients` table)

> 💡 **RECOMMENDATION:** If your Main App has a `clients` table, consider merging it with the agency module's `clients` table by adding `agency_id` as a nullable foreign key. See "Foreign Key Strategy" in `DATABASE_SCHEMA.md`.

---

#### Step 1.3: Review Environment Variables
Read `ENV_VARIABLES.md` and ensure you have all required secrets.

**Critical Check:**
```bash
# Verify these exist in your Main App's .env
echo $SUPABASE_URL
echo $SUPABASE_ANON_KEY
echo $SUPABASE_SERVICE_ROLE_KEY
```

---

### **PHASE 2: DATABASE MIGRATION** ⏱️ ~2-3 hours

#### Step 2.1: Create New Migration File
```bash
cd {MAIN_APP}
supabase migration new agency_module_integration
```

This creates: `supabase/migrations/{TIMESTAMP}_agency_module_integration.sql`

---

#### Step 2.2: Copy Migration Content

**Source:** `/supabase/migrations/20250115000000_agency_module_schema.sql` (this module)
**Destination:** `{MAIN_APP}/supabase/migrations/{TIMESTAMP}_agency_module_integration.sql`

**What to Copy:**
```sql
-- 1. Tables (agencies, clients, agency_members, agency_projects)
-- 2. Indexes
-- 3. RLS policies
-- 4. Helper functions (get_agency_id, get_user_role, etc.)
-- 5. Triggers (on_auth_user_created_agency, on_project_created, etc.)
-- 6. Timestamp update triggers
```

> ⚠️ **WARNING - HANDLE CONFLICTS:**

If your Main App **already has a `clients` table**, you have two options:

**Option A: Add Agency Support to Existing Table**
```sql
-- Instead of creating a new clients table, modify existing:
ALTER TABLE public.clients ADD COLUMN agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE;
CREATE INDEX idx_clients_agency_id ON public.clients(agency_id);

-- Update RLS policies to include agency isolation
DROP POLICY IF EXISTS "existing_client_policy" ON public.clients;
CREATE POLICY "agency_members_can_view_clients"
    ON public.clients FOR SELECT
    USING (
        agency_id IS NULL  -- Allow non-agency clients
        OR agency_id = public.get_agency_id()  -- Or agency-owned clients
    );
```

**Option B: Rename Agency Module Tables**
```sql
-- Rename to avoid conflicts
CREATE TABLE agency_clients (...)  -- Instead of clients
CREATE TABLE agency_projects (...) -- Keep as-is or rename
```

---

#### Step 2.3: Apply Migration Locally (Test First!)
```bash
# Reset local database and apply migrations
supabase db reset

# If successful, you'll see all migrations applied
# If errors occur, fix them before proceeding
```

**Common Errors:**
- **"relation already exists"**: Table name conflict (see Step 1.2)
- **"function already exists"**: Function name conflict (rename or merge)
- **"column does not exist"**: Missing dependency (check if auth.users exists)

---

#### Step 2.4: Test Database Functions
```sql
-- Test in Supabase SQL Editor (local)

-- Test 1: Agency creation trigger
SELECT * FROM agencies;  -- Should be empty

-- Sign up a test user with agency metadata (via Supabase Auth UI or SDK)
-- Then check:
SELECT * FROM agencies;  -- Should have 1 row
SELECT * FROM agency_members;  -- Should have 1 row linking user to agency

-- Test 2: Helper functions
SELECT public.get_agency_id();  -- Should return UUID or NULL
SELECT public.get_user_role();  -- Should return 'admin', 'member', 'viewer', or NULL

-- Test 3: RLS policies
-- Try to insert a client without being authenticated (should fail)
INSERT INTO clients (agency_id, name, email) VALUES (
    (SELECT id FROM agencies LIMIT 1),
    'Test Client',
    'test@example.com'
);  -- Should error: "new row violates row-level security policy"
```

---

#### Step 2.5: Deploy to Production (Staged Rollout)

> ⚠️ **CRITICAL PRODUCTION DEPLOYMENT STEPS:**

**Staging Environment First:**
```bash
# Link to staging project
supabase link --project-ref {STAGING_PROJECT_REF}

# Push migrations
supabase db push

# Monitor for errors
supabase db remote changes

# Test thoroughly in staging before production!
```

**Production Deployment:**
```bash
# Link to production
supabase link --project-ref {PRODUCTION_PROJECT_REF}

# Review what will be pushed
supabase db remote changes

# Push migrations (point of no return!)
supabase db push

# Verify
supabase db remote commit
```

**Post-Deployment Checklist:**
- [ ] All tables created successfully
- [ ] RLS policies active (`SELECT * FROM pg_policies WHERE schemaname = 'public'`)
- [ ] Triggers working (`SELECT * FROM pg_trigger WHERE tgname LIKE '%agency%'`)
- [ ] Functions deployed (`SELECT routine_name FROM information_schema.routines WHERE routine_schema = 'public'`)

---

### **PHASE 3: EDGE FUNCTIONS DEPLOYMENT** ⏱️ ~30 min

#### Step 3.1: Copy Edge Function
```bash
cd {MAIN_APP}

# Copy the entire edge function folder
cp -r {AGENCY_MODULE}/supabase/functions/ai-website-generator ./supabase/functions/

# Verify files copied
ls -la supabase/functions/ai-website-generator/
# Should show: index.ts, deno.json
```

---

#### Step 3.2: Update Edge Function Environment Variables

**Critical:** Edge functions need access to Supabase Service Role Key.

**In Supabase Dashboard:**
1. Go to **Project Settings** → **Edge Functions** → **Secrets**
2. Add secret:
   - Name: `SUPABASE_SERVICE_ROLE_KEY`
   - Value: Your service role key from **Project Settings** → **API**

**Via CLI:**
```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="{YOUR_SERVICE_ROLE_KEY}" --project-ref {PROJECT_REF}
```

---

#### Step 3.3: Deploy Edge Function
```bash
# Deploy to production
supabase functions deploy ai-website-generator --project-ref {PRODUCTION_PROJECT_REF}

# Verify deployment
supabase functions list --project-ref {PRODUCTION_PROJECT_REF}

# Test the endpoint
curl -X POST "https://{PROJECT_REF}.supabase.co/functions/v1/ai-website-generator" \
  -H "Content-Type: application/json" \
  -d '{"project_id": "test-uuid-here"}'

# Should return: {"success": false, "error": "Project not found"} (expected for invalid UUID)
```

---

#### Step 3.4: Monitor Edge Function Logs
```bash
# View real-time logs
supabase functions logs ai-website-generator --project-ref {PROJECT_REF}

# Or view in Supabase Dashboard:
# Dashboard → Edge Functions → ai-website-generator → Logs
```

---

### **PHASE 4: TYPES & SDK INTEGRATION** ⏱️ ~1 hour

#### Step 4.1: Copy TypeScript Types
```bash
cd {MAIN_APP}

# Create types directory if it doesn't exist
mkdir -p src/types

# Copy agency types
cp {AGENCY_MODULE}/src/types/agency.types.ts ./src/types/
```

---

#### Step 4.2: Generate Database Types
```bash
# Generate TypeScript types from your database schema
supabase gen types typescript --project-ref {PROJECT_REF} > src/types/database.types.ts

# Or for local:
supabase gen types typescript --local > src/types/database.types.ts
```

---

#### Step 4.3: Update Supabase Client Initialization

**If your Main App already uses Supabase:**

```typescript
// Existing code in {MAIN_APP}/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'  // Updated to include agency tables

export const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
```

**If your Main App doesn't have Supabase client yet:**

```typescript
// Create {MAIN_APP}/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

export const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
```

---

#### Step 4.4: Copy SDK Examples (Optional)
```bash
# Copy example SDK usage for reference
cp {AGENCY_MODULE}/examples/client-example.ts {MAIN_APP}/examples/agency-sdk-usage.ts
```

This file shows how to:
- Sign up agencies
- Create clients
- Manage projects
- Trigger AI generation
- Query analytics

---

### **PHASE 5: FRONTEND INTEGRATION** ⏱️ ~2-4 hours

> 💡 **NOTE:** The Agency Module is backend-only. You'll need to build your own frontend in the Main App.

#### Step 5.1: Create Agency Dashboard Routes (Next.js Example)

**Example Route Structure:**
```
{MAIN_APP}/app/
├── agency/
│   ├── layout.tsx              # Agency layout with auth check
│   ├── page.tsx                # Dashboard overview
│   ├── clients/
│   │   ├── page.tsx            # Client list
│   │   └── [id]/page.tsx       # Client details
│   ├── projects/
│   │   ├── page.tsx            # Project list
│   │   └── [id]/page.tsx       # Project details
│   └── team/
│       └── page.tsx            # Team management
```

**Sample Dashboard Page:**
```tsx
// {MAIN_APP}/app/agency/page.tsx
import { supabase } from '@/lib/supabase'
import { AgencyRole } from '@/types/agency.types'

export default async function AgencyDashboard() {
  // Fetch agency data
  const { data: agency } = await supabase
    .from('agencies')
    .select('*')
    .single()

  // Fetch stats
  const { count: clientCount } = await supabase
    .from('clients')
    .select('*', { count: 'exact', head: true })

  const { count: projectCount } = await supabase
    .from('agency_projects')
    .select('*', { count: 'exact', head: true })

  return (
    <div>
      <h1>{agency?.name} Dashboard</h1>
      <div>
        <p>Total Clients: {clientCount}</p>
        <p>Total Projects: {projectCount}</p>
      </div>
    </div>
  )
}
```

---

#### Step 5.2: Implement Authentication Flow

**Signup with Agency Creation:**
```typescript
// In your signup form component
import { supabase } from '@/lib/supabase'

async function signUpAgency(email: string, password: string, agencyName: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        type: 'agency',  // Triggers agency creation trigger
        agency_name: agencyName,
        branding_config: {
          primary_color: '#0066CC'
        }
      }
    }
  })

  if (error) throw error
  return data
}
```

**Login:**
```typescript
async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  })

  if (error) throw error
  return data
}
```

---

#### Step 5.3: Implement RBAC Checks

**Example Permission Hook:**
```typescript
// {MAIN_APP}/hooks/useAgencyRole.ts
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { AgencyRole } from '@/types/agency.types'

export function useAgencyRole() {
  const [role, setRole] = useState<AgencyRole | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchRole() {
      const { data, error } = await supabase.rpc('get_user_role')
      if (!error && data) {
        setRole(data as AgencyRole)
      }
      setLoading(false)
    }
    fetchRole()
  }, [])

  return {
    role,
    loading,
    isAdmin: role === AgencyRole.ADMIN,
    isMember: role === AgencyRole.MEMBER || role === AgencyRole.ADMIN,
    isViewer: role === AgencyRole.VIEWER
  }
}
```

**Usage in Components:**
```tsx
import { useAgencyRole } from '@/hooks/useAgencyRole'

export default function ClientManagement() {
  const { isAdmin, isMember } = useAgencyRole()

  if (!isMember) {
    return <div>Access denied. Members only.</div>
  }

  return (
    <div>
      {isAdmin && <button>Delete Client</button>}
      {/* Other UI */}
    </div>
  )
}
```

---

### **PHASE 6: TESTING & VALIDATION** ⏱️ ~1-2 hours

#### Step 6.1: Database Integration Tests
```sql
-- Run in Supabase SQL Editor

-- Test 1: Agency creation via trigger
-- (Sign up a user via Auth UI, then check)
SELECT * FROM agencies;
SELECT * FROM agency_members;

-- Test 2: Client creation with RLS
INSERT INTO clients (name, email) VALUES ('Test Client', 'test@example.com');
SELECT * FROM clients;

-- Test 3: Project creation
INSERT INTO agency_projects (client_id, ai_prompt, status)
VALUES (
    (SELECT id FROM clients LIMIT 1),
    'Create a modern SaaS landing page',
    'pending'
);
SELECT * FROM agency_projects;

-- Test 4: Check RLS isolation
-- Create second agency/user and verify they can't see first agency's data
```

---

#### Step 6.2: Edge Function Tests
```bash
# Test AI generation flow
curl -X POST "https://{PROJECT_REF}.supabase.co/functions/v1/ai-website-generator" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer {ANON_KEY}" \
  -d '{
    "project_id": "{REAL_PROJECT_UUID_FROM_DB}"
  }'

# Expected response (after ~2 seconds):
# {
#   "success": true,
#   "project_id": "...",
#   "generated_url": "https://generated-sites.example.com/.../index.html",
#   "storage_path": "websites/..."
# }

# Verify in database that status changed to 'live'
```

---

#### Step 6.3: Frontend Integration Tests
- [ ] User can sign up and agency is auto-created
- [ ] User can view dashboard with stats
- [ ] Admin can create clients
- [ ] Member can create projects
- [ ] Viewer can only read data
- [ ] Users from different agencies cannot see each other's data
- [ ] Project creation triggers AI generation
- [ ] Generated URL appears in project record

---

## 🚨 HIGH-RISK MERGE AREAS

### **1. Existing `clients` Table Conflict** ⚠️ CRITICAL

**Problem:** Your Main App may already have a `clients` table with different schema.

**Solutions:**

**Option A: Rename Agency Module Table**
```sql
-- In your new migration file, rename:
CREATE TABLE agency_customers (...) -- Instead of clients
-- Update all foreign keys and references
```

**Option B: Merge Schemas**
```sql
-- Add agency support to existing clients table:
ALTER TABLE public.clients
ADD COLUMN agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL;

-- Make it optional (null = non-agency client)
-- Update RLS to handle both cases
```

**Option C: Namespace Separation**
```sql
-- Keep both tables, use application logic to determine which to use
-- E.g., agency clients vs. regular clients
```

---

### **2. Authentication Flow Conflicts** ⚠️ HIGH

**Problem:** Your Main App may have custom `on_auth_user_created` triggers.

**Solution: Merge Trigger Logic**
```sql
-- Example merged trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    -- Existing Main App logic
    IF NEW.raw_user_meta_data->>'app_role' = 'customer' THEN
        INSERT INTO public.customers (user_id, ...) VALUES (NEW.id, ...);
    END IF;

    -- New Agency Module logic
    IF NEW.raw_user_meta_data->>'type' = 'agency' THEN
        -- Create agency
        INSERT INTO public.agencies (name, ...) VALUES (...);
        -- Create agency_member link
        ...
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

### **3. RLS Policy Conflicts** ⚠️ MEDIUM

**Problem:** Overlapping RLS policies on same table.

**Solution: Review and Merge**
```sql
-- Check existing policies
SELECT * FROM pg_policies WHERE tablename = 'clients';

-- Merge with AND/OR logic
CREATE POLICY "combined_client_access"
    ON public.clients FOR SELECT
    USING (
        (user_id = auth.uid())  -- Existing: user owns client
        OR
        (agency_id = public.get_agency_id())  -- New: agency owns client
    );
```

---

### **4. TypeScript Type Conflicts** ⚠️ LOW

**Problem:** Main App may have different `Client` type.

**Solution: Namespace Types**
```typescript
// Main App types
export interface AppClient {
    id: string
    user_id: string
    // ... existing fields
}

// Agency Module types (rename or namespace)
export interface AgencyClient {
    id: string
    agency_id: string
    name: string
    email: string
    // ... agency-specific fields
}

// Or use namespaces
export namespace Agency {
    export interface Client { ... }
    export interface Project { ... }
}
```

---

## ✅ POST-MERGE VERIFICATION CHECKLIST

After completing all phases, verify:

### Database
- [ ] All 4 tables created (`agencies`, `clients`, `agency_members`, `agency_projects`)
- [ ] All indexes created (check with `\di` in psql)
- [ ] RLS enabled on all tables (`SELECT * FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true`)
- [ ] All 5 functions deployed (`get_agency_id`, `get_user_role`, `complete_project_generation`, etc.)
- [ ] All triggers active (check with `SELECT * FROM pg_trigger`)

### Edge Functions
- [ ] `ai-website-generator` deployed
- [ ] Function has `SUPABASE_SERVICE_ROLE_KEY` secret
- [ ] Function logs show no errors
- [ ] Test endpoint returns expected response

### Types
- [ ] `agency.types.ts` copied to Main App
- [ ] `database.types.ts` regenerated to include new tables
- [ ] Supabase client uses updated `Database` type

### Authentication
- [ ] Agency signup creates agency + agency_member records
- [ ] JWT tokens include user metadata
- [ ] `get_agency_id()` returns correct agency for logged-in user

### Authorization
- [ ] Admin users can manage all resources
- [ ] Member users can create/update but not delete
- [ ] Viewer users have read-only access
- [ ] Users from different agencies cannot see each other's data

### Frontend (if applicable)
- [ ] Agency dashboard accessible
- [ ] Client CRUD operations work
- [ ] Project creation triggers AI generation
- [ ] Team management functional

---

## 🔄 ROLLBACK PLAN

If the merge fails, follow these steps to rollback:

### Rollback Database
```bash
# Restore from backup created in Phase 1
supabase db remote restore backup_before_agency_merge.sql --project-ref {PROJECT_REF}

# Or rollback specific migration
supabase migration repair {TIMESTAMP}_agency_module_integration --status reverted
```

### Rollback Edge Functions
```bash
# Delete deployed function
supabase functions delete ai-website-generator --project-ref {PROJECT_REF}
```

### Rollback Code
```bash
# Remove copied types
rm {MAIN_APP}/src/types/agency.types.ts

# Revert Supabase client if modified
git checkout {MAIN_APP}/lib/supabase.ts

# Remove agency routes if created
rm -rf {MAIN_APP}/app/agency
```

---

## 📞 SUPPORT & TROUBLESHOOTING

### Common Issues

**Issue: Migration fails with "relation already exists"**
- **Cause:** Table name conflict
- **Solution:** See "Audit Naming Conflicts" in Phase 1, Step 1.2

**Issue: RLS policies block all queries**
- **Cause:** `get_agency_id()` returns NULL
- **Solution:** Verify user is linked to agency in `agency_members` table

**Issue: Edge function returns 401 Unauthorized**
- **Cause:** Missing or incorrect `SUPABASE_SERVICE_ROLE_KEY`
- **Solution:** Set secret via `supabase secrets set SUPABASE_SERVICE_ROLE_KEY=...`

**Issue: Triggers not firing**
- **Cause:** Trigger disabled or function error
- **Solution:** Check `SELECT * FROM pg_trigger` and test trigger function manually

---

## 📚 RELATED DOCUMENTATION

- **`DATABASE_SCHEMA.md`** - Complete ER diagram and table documentation
- **`ENV_VARIABLES.md`** - Environment variable checklist
- **`API_SURFACE.md`** - API endpoints and Supabase RPC functions
- **`TYPES_SDK.md`** - TypeScript integration guide

---

## 🎉 SUCCESS CRITERIA

Your merge is complete when:

1. ✅ All database tables and functions deployed
2. ✅ Edge functions responding correctly
3. ✅ No RLS policy violations in logs
4. ✅ Test agency can be created via signup
5. ✅ Test client and project can be created
6. ✅ AI generation completes and updates project status
7. ✅ Multi-tenancy isolation verified (agencies can't see each other's data)

---

**Next Steps:** Proceed to `DATABASE_SCHEMA.md` for detailed schema documentation.
