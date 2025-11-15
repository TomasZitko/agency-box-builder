# 📦 TYPESCRIPT TYPES & SDK INTEGRATION

**Document Version:** 1.0
**Last Updated:** 2025-01-15
**Source File:** `/src/types/agency.types.ts`

---

## 📋 EXECUTIVE SUMMARY

This document provides comprehensive guidance for integrating the Agency Module's TypeScript types into your Main App. Proper type integration ensures:

- ✅ Type-safe database queries
- ✅ Auto-completion in IDEs
- ✅ Compile-time error detection
- ✅ Better documentation through types
- ✅ Reduced runtime errors

**Type Categories:**
1. **Database Types** - Auto-generated from database schema
2. **Business Logic Types** - Enums, interfaces, and business objects
3. **Input Types** - For creating/updating records
4. **Response Types** - API response wrappers
5. **Utility Types** - Helpers and utilities

---

## 🗂️ TABLE OF CONTENTS

- [Installation](#installation)
- [Core Enums](#core-enums)
- [Table Interface Types](#table-interface-types)
- [Input Types (CRUD Operations)](#input-types-crud-operations)
- [Response Types](#response-types)
- [Supabase Database Type](#supabase-database-type)
- [Type Guards](#type-guards)
- [Usage Examples](#usage-examples)
- [Naming Conflict Resolution](#naming-conflict-resolution)

---

## 🚀 INSTALLATION

### Step 1: Copy Type Definitions

```bash
cd {MAIN_APP}

# Create types directory if it doesn't exist
mkdir -p src/types

# Copy agency types from module
cp {AGENCY_MODULE}/src/types/agency.types.ts ./src/types/

# Verify file exists
ls -la src/types/agency.types.ts
```

---

### Step 2: Generate Database Types

Supabase can auto-generate TypeScript types from your database schema:

```bash
# Generate types from remote database
supabase gen types typescript --project-ref {PROJECT_REF} > src/types/database.types.ts

# Or from local database
supabase gen types typescript --local > src/types/database.types.ts
```

**Generated File Structure:**
```typescript
// src/types/database.types.ts
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      agencies: { Row: {...}, Insert: {...}, Update: {...} }
      clients: { Row: {...}, Insert: {...}, Update: {...} }
      agency_members: { Row: {...}, Insert: {...}, Update: {...} }
      agency_projects: { Row: {...}, Insert: {...}, Update: {...} }
    }
    Functions: {
      get_agency_id: { Args: {}; Returns: string }
      get_user_role: { Args: {}; Returns: string }
      complete_project_generation: { Args: {...}; Returns: {...} }
    }
  }
}
```

---

### Step 3: Update Supabase Client

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

export const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// Now all queries are fully typed!
```

---

## 🏷️ CORE ENUMS

### `AgencyRole` - Team Member Roles

**Source:** `/src/types/agency.types.ts`

```typescript
export enum AgencyRole {
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer'
}
```

**Usage:**
```typescript
import { AgencyRole } from '@/types/agency.types'

// Type-safe role assignment
const role: AgencyRole = AgencyRole.ADMIN

// Use in queries
await supabase
  .from('agency_members')
  .insert({ user_id: userId, role: AgencyRole.MEMBER })

// Switch statements
switch (userRole) {
  case AgencyRole.ADMIN:
    // Admin-specific logic
    break
  case AgencyRole.MEMBER:
    // Member-specific logic
    break
  case AgencyRole.VIEWER:
    // Viewer-specific logic
    break
}
```

**Permission Hierarchy:**
```
ADMIN > MEMBER > VIEWER
  ↓       ↓        ↓
Full   CRUD     Read-only
```

---

### `ProjectStatus` - Project Lifecycle States

**Source:** `/src/types/agency.types.ts`

```typescript
export enum ProjectStatus {
  PENDING = 'pending',
  GENERATING = 'generating',
  LIVE = 'live',
  FAILED = 'failed'
}
```

**Status Flow:**
```
PENDING → GENERATING → LIVE
              ↓
            FAILED → (retry) → GENERATING
```

**Usage:**
```typescript
import { ProjectStatus } from '@/types/agency.types'

// Filter by status
const { data } = await supabase
  .from('agency_projects')
  .select('*')
  .eq('status', ProjectStatus.LIVE)

// Status checks
if (project.status === ProjectStatus.GENERATING) {
  console.log('Website is being generated...')
}

// Display logic
const statusColors = {
  [ProjectStatus.PENDING]: 'gray',
  [ProjectStatus.GENERATING]: 'blue',
  [ProjectStatus.LIVE]: 'green',
  [ProjectStatus.FAILED]: 'red'
}
```

---

## 📊 TABLE INTERFACE TYPES

### `Agency` - Agency/Tenant Record

**Source:** `/src/types/agency.types.ts`

```typescript
export interface Agency {
  id: string                      // UUID
  name: string                    // Agency name
  branding_config: BrandingConfig // Branding settings (JSONB)
  stripe_connect_id: string | null // Stripe Connect account ID
  created_at: string              // ISO timestamp
  updated_at: string              // ISO timestamp
}
```

**Related Types:**
```typescript
export interface BrandingConfig {
  logo_url?: string
  primary_color?: string      // Hex color
  secondary_color?: string    // Hex color
  company_website?: string
  custom_domain?: string
  email_from_name?: string
  email_from_address?: string
  footer_text?: string
}
```

**Usage:**
```typescript
// Fetch agency with full type safety
const { data: agency, error } = await supabase
  .from('agencies')
  .select('*')
  .single()

if (agency) {
  // TypeScript knows all properties
  console.log(agency.name)  // ✅ Type-safe
  console.log(agency.branding_config.primary_color)  // ✅ Type-safe
  console.log(agency.unknown_field)  // ❌ TypeScript error!
}

// Update branding
const newBranding: BrandingConfig = {
  logo_url: 'https://example.com/logo.png',
  primary_color: '#0066CC'
}

await supabase
  .from('agencies')
  .update({ branding_config: newBranding })
  .eq('id', agency.id)
```

---

### `Client` - Customer Record

**Source:** `/src/types/agency.types.ts`

```typescript
export interface Client {
  id: string                  // UUID
  agency_id: string          // Foreign key to agencies
  name: string               // Client name
  email: string              // Client email
  metadata: ClientMetadata   // Additional info (JSONB)
  created_at: string         // ISO timestamp
  updated_at: string         // ISO timestamp
}
```

**Related Types:**
```typescript
export interface ClientMetadata {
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

**Usage:**
```typescript
// Create client with type-safe metadata
const newClient: CreateClientInput = {
  name: 'John Doe',
  email: 'john@example.com',
  metadata: {
    phone: '+1-555-0123',
    company: 'Acme Corp',
    industry: 'Technology',
    address: {
      city: 'San Francisco',
      state: 'CA'
    }
  }
}

const { data, error } = await supabase
  .from('clients')
  .insert(newClient)
  .select()
  .single()
```

---

### `AgencyMember` - Team Member Record

**Source:** `/src/types/agency.types.ts`

```typescript
export interface AgencyMember {
  id: string           // UUID
  agency_id: string   // Foreign key to agencies
  user_id: string     // Foreign key to auth.users
  role: AgencyRole    // admin | member | viewer
  created_at: string  // ISO timestamp
  updated_at: string  // ISO timestamp
}
```

**With User Join:**
```typescript
export interface AgencyMemberWithUser extends AgencyMember {
  user: {
    email: string
    created_at: string
  }
}
```

**Usage:**
```typescript
// Fetch team with user details
const { data: team } = await supabase
  .from('agency_members')
  .select(`
    *,
    user:user_id (
      email,
      created_at
    )
  `)

// Type assertion for joined data
const typedTeam = team as AgencyMemberWithUser[]

typedTeam.forEach(member => {
  console.log(member.user.email)  // ✅ Type-safe
  console.log(member.role)        // ✅ Type-safe
})
```

---

### `AgencyProject` - Website Generation Project

**Source:** `/src/types/agency.types.ts`

```typescript
export interface AgencyProject {
  id: string                   // UUID
  client_id: string           // Foreign key to clients
  agency_id: string          // Foreign key to agencies
  ai_prompt: string          // User's generation prompt
  status: ProjectStatus      // pending | generating | live | failed
  storage_path: string | null // Path to generated files
  generated_url: string | null // Public URL
  metadata: ProjectMetadata  // Additional info (JSONB)
  created_at: string         // ISO timestamp
  updated_at: string         // ISO timestamp
}
```

**Related Types:**
```typescript
export interface ProjectMetadata {
  // Generation tracking
  generation_started_at?: string
  generation_completed_at?: string
  generation_duration_ms?: number
  retry_count?: number

  // AI details
  ai_model_used?: string
  template_used?: string
  pages_generated?: string[]

  // Error tracking
  error_message?: string
  error_code?: string
  error_stack?: string

  // Deployment
  deployment_id?: string
  cloudflare_zone_id?: string
  dns_records_created?: string[]

  // Custom
  custom_fields?: Record<string, any>
}
```

**Usage:**
```typescript
// Create project
const newProject: CreateProjectInput = {
  client_id: clientId,
  ai_prompt: 'Create a modern SaaS landing page',
  metadata: {
    template_used: 'modern-saas'
  }
}

const { data: project } = await supabase
  .from('agency_projects')
  .insert(newProject)
  .select()
  .single()

// Wait for completion
if (project.status === ProjectStatus.GENERATING) {
  // Poll for updates or use Realtime
}
```

---

## ✍️ INPUT TYPES (CRUD OPERATIONS)

### `CreateAgencyInput` - Create Agency

```typescript
export interface CreateAgencyInput {
  name: string
  branding_config?: BrandingConfig
  stripe_connect_id?: string
}
```

**Usage:**
```typescript
// Usually created via signup trigger, but can be created manually
const input: CreateAgencyInput = {
  name: 'Digital Agency Inc',
  branding_config: {
    primary_color: '#0066CC'
  }
}
```

---

### `UpdateAgencyInput` - Update Agency

```typescript
export interface UpdateAgencyInput {
  name?: string
  branding_config?: BrandingConfig
  stripe_connect_id?: string
}
```

**Usage:**
```typescript
const updates: UpdateAgencyInput = {
  name: 'New Agency Name',
  branding_config: {
    ...existingBranding,
    primary_color: '#FF0000'
  }
}

await supabase
  .from('agencies')
  .update(updates)
  .eq('id', agencyId)
```

---

### `CreateClientInput` - Create Client

```typescript
export interface CreateClientInput {
  agency_id: string  // Usually auto-set by RLS
  name: string
  email: string
  metadata?: ClientMetadata
}
```

**Usage:**
```typescript
const input: CreateClientInput = {
  agency_id: agencyId,  // Auto-filled by RLS in most cases
  name: 'Jane Doe',
  email: 'jane@example.com',
  metadata: {
    company: 'Tech Startup',
    industry: 'SaaS'
  }
}

const { data, error } = await supabase
  .from('clients')
  .insert(input)
  .select()
```

---

### `UpdateClientInput` - Update Client

```typescript
export interface UpdateClientInput {
  name?: string
  email?: string
  metadata?: ClientMetadata
}
```

---

### `CreateProjectInput` - Create Project

```typescript
export interface CreateProjectInput {
  client_id: string
  agency_id: string  // Usually auto-set by RLS
  ai_prompt: string
  metadata?: ProjectMetadata
}
```

**Usage:**
```typescript
const input: CreateProjectInput = {
  client_id: clientId,
  agency_id: agencyId,  // Auto-filled by RLS
  ai_prompt: 'Create a modern portfolio website for a photographer',
  metadata: {
    template_used: 'portfolio',
    custom_fields: {
      color_scheme: 'dark'
    }
  }
}

const { data } = await supabase
  .from('agency_projects')
  .insert(input)
  .select()
// Triggers AI generation automatically
```

---

### `UpdateProjectInput` - Update Project

```typescript
export interface UpdateProjectInput {
  ai_prompt?: string
  status?: ProjectStatus
  storage_path?: string
  generated_url?: string
  metadata?: ProjectMetadata
}
```

---

### `CreateMemberInput` - Add Team Member

```typescript
export interface CreateMemberInput {
  agency_id: string  // Usually auto-set by RLS
  user_id: string    // Must exist in auth.users
  role: AgencyRole
}
```

**Usage:**
```typescript
const input: CreateMemberInput = {
  agency_id: agencyId,
  user_id: newUserId,
  role: AgencyRole.MEMBER
}

await supabase
  .from('agency_members')
  .insert(input)
```

---

## 📤 RESPONSE TYPES

### `ApiResponse<T>` - Generic API Response

```typescript
export interface ApiResponse<T> {
  data?: T
  error?: ApiError
}

export interface ApiError {
  message: string
  code?: string
  details?: any
}
```

**Usage:**
```typescript
async function getClient(id: string): Promise<ApiResponse<Client>> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .single()

  return {
    data: data || undefined,
    error: error ? {
      message: error.message,
      code: error.code,
      details: error.details
    } : undefined
  }
}

// Consumer
const response = await getClient(clientId)
if (response.error) {
  console.error('Error:', response.error.message)
} else if (response.data) {
  console.log('Client:', response.data.name)
}
```

---

### `PaginatedResponse<T>` - Paginated List Response

```typescript
export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    page_size: number
    total_count: number
    total_pages: number
  }
}
```

**Usage:**
```typescript
async function getClients(page = 1, pageSize = 10): Promise<PaginatedResponse<Client>> {
  const start = (page - 1) * pageSize
  const end = start + pageSize - 1

  const { data, error, count } = await supabase
    .from('clients')
    .select('*', { count: 'exact' })
    .range(start, end)

  return {
    data: data || [],
    pagination: {
      page,
      page_size: pageSize,
      total_count: count || 0,
      total_pages: Math.ceil((count || 0) / pageSize)
    }
  }
}

// Consumer
const response = await getClients(1, 10)
console.log(`Showing page ${response.pagination.page} of ${response.pagination.total_pages}`)
```

---

## 🗄️ SUPABASE DATABASE TYPE

The auto-generated `Database` type from Supabase provides complete type safety.

**Source:** `/src/types/database.types.ts` (auto-generated)

```typescript
export interface Database {
  public: {
    Tables: {
      agencies: {
        Row: Agency
        Insert: CreateAgencyInput & { id?: string }
        Update: UpdateAgencyInput
      }
      clients: {
        Row: Client
        Insert: CreateClientInput & { id?: string }
        Update: UpdateClientInput
      }
      agency_members: {
        Row: AgencyMember
        Insert: CreateMemberInput & { id?: string }
        Update: { role?: AgencyRole }
      }
      agency_projects: {
        Row: AgencyProject
        Insert: CreateProjectInput & { id?: string; status?: ProjectStatus }
        Update: UpdateProjectInput
      }
    }
    Functions: {
      get_agency_id: {
        Args: Record<string, never>
        Returns: string
      }
      get_user_role: {
        Args: Record<string, never>
        Returns: AgencyRole
      }
      complete_project_generation: {
        Args: {
          p_project_id: string
          p_status: ProjectStatus
          p_generated_url?: string
          p_storage_path?: string
          p_metadata?: ProjectMetadata
        }
        Returns: AgencyProject
      }
    }
  }
}
```

**Usage with Supabase Client:**
```typescript
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// All queries are now fully typed!
const { data } = await supabase
  .from('clients')  // ✅ Auto-complete suggests: agencies, clients, agency_members, agency_projects
  .select('*')      // ✅ Return type is Client[]

const role = await supabase.rpc('get_user_role')  // ✅ Return type is AgencyRole
```

---

## 🛡️ TYPE GUARDS

Type guards help with runtime type checking.

**Source:** Create in `/src/types/type-guards.ts`

```typescript
import { AgencyRole, ProjectStatus } from './agency.types'

export function isAgencyRole(value: any): value is AgencyRole {
  return Object.values(AgencyRole).includes(value)
}

export function isProjectStatus(value: any): value is ProjectStatus {
  return Object.values(ProjectStatus).includes(value)
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function isUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}
```

**Usage:**
```typescript
import { isAgencyRole, isProjectStatus } from '@/types/type-guards'

// Safe role assignment
const userRole: unknown = 'admin'
if (isAgencyRole(userRole)) {
  // TypeScript now knows userRole is AgencyRole
  console.log(userRole.toUpperCase())  // ✅ Type-safe
}

// Validate API input
function updateProject(projectId: string, status: unknown) {
  if (!isProjectStatus(status)) {
    throw new Error('Invalid status')
  }

  // status is now typed as ProjectStatus
  await supabase
    .from('agency_projects')
    .update({ status })
    .eq('id', projectId)
}
```

---

## 💡 USAGE EXAMPLES

### Example 1: Type-Safe Client Creation

```typescript
import { supabase } from '@/lib/supabase'
import type { Client, CreateClientInput, ClientMetadata } from '@/types/agency.types'

async function createClient(input: CreateClientInput): Promise<Client | null> {
  const { data, error } = await supabase
    .from('clients')
    .insert(input)
    .select()
    .single()

  if (error) {
    console.error('Error creating client:', error.message)
    return null
  }

  return data
}

// Usage
const newClient = await createClient({
  agency_id: agencyId,
  name: 'John Doe',
  email: 'john@example.com',
  metadata: {
    company: 'Acme Corp',
    industry: 'Technology',
    custom_fields: {
      deal_size: 50000
    }
  }
})

if (newClient) {
  console.log('Created client:', newClient.name)
  console.log('Client ID:', newClient.id)
}
```

---

### Example 2: Type-Safe Project Fetching with Joins

```typescript
import type { AgencyProject, Client } from '@/types/agency.types'

interface ProjectWithClient extends AgencyProject {
  clients: Client
}

async function getProjectsWithClients(): Promise<ProjectWithClient[]> {
  const { data, error } = await supabase
    .from('agency_projects')
    .select(`
      *,
      clients (*)
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching projects:', error)
    return []
  }

  return data as ProjectWithClient[]
}

// Usage
const projects = await getProjectsWithClients()
projects.forEach(project => {
  console.log(`Project for ${project.clients.name}: ${project.status}`)
})
```

---

### Example 3: Type-Safe Role-Based Rendering

```typescript
import { AgencyRole } from '@/types/agency.types'
import { supabase } from '@/lib/supabase'

async function getUserPermissions() {
  const { data: role } = await supabase.rpc('get_user_role')

  return {
    canDelete: role === AgencyRole.ADMIN,
    canEdit: role === AgencyRole.ADMIN || role === AgencyRole.MEMBER,
    canView: true
  }
}

// In React component
function ClientManagement() {
  const [permissions, setPermissions] = useState({
    canDelete: false,
    canEdit: false,
    canView: false
  })

  useEffect(() => {
    getUserPermissions().then(setPermissions)
  }, [])

  return (
    <div>
      {permissions.canView && <ClientList />}
      {permissions.canEdit && <EditClientButton />}
      {permissions.canDelete && <DeleteClientButton />}
    </div>
  )
}
```

---

### Example 4: Type-Safe Project Status Updates

```typescript
import { ProjectStatus, type AgencyProject } from '@/types/agency.types'

async function monitorProjectGeneration(projectId: string): Promise<AgencyProject | null> {
  return new Promise((resolve) => {
    const channel = supabase
      .channel(`project-${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'agency_projects',
          filter: `id=eq.${projectId}`
        },
        (payload) => {
          const project = payload.new as AgencyProject

          if (project.status === ProjectStatus.LIVE) {
            console.log('✅ Website is live!', project.generated_url)
            channel.unsubscribe()
            resolve(project)
          } else if (project.status === ProjectStatus.FAILED) {
            console.error('❌ Generation failed:', project.metadata?.error_message)
            channel.unsubscribe()
            resolve(null)
          }
        }
      )
      .subscribe()
  })
}

// Usage
const project = await supabase
  .from('agency_projects')
  .insert({ client_id: clientId, ai_prompt: 'Create a landing page' })
  .select()
  .single()

if (project.data) {
  console.log('⏳ Waiting for generation...')
  const completedProject = await monitorProjectGeneration(project.data.id)
  if (completedProject) {
    console.log('Done!', completedProject.generated_url)
  }
}
```

---

## ⚠️ NAMING CONFLICT RESOLUTION

If your Main App already has types with the same names (e.g., `Client`, `Project`), use one of these strategies:

### Strategy 1: Namespace Types

**Create:** `/src/types/agency.types.ts`
```typescript
export namespace Agency {
  export interface Client {
    id: string
    agency_id: string
    name: string
    email: string
    // ...
  }

  export interface Project {
    id: string
    client_id: string
    // ...
  }

  export enum Role {
    ADMIN = 'admin',
    MEMBER = 'member',
    VIEWER = 'viewer'
  }
}
```

**Usage:**
```typescript
import { Agency } from '@/types/agency.types'

const client: Agency.Client = { ... }
const role: Agency.Role = Agency.Role.ADMIN
```

---

### Strategy 2: Prefix Types

```typescript
export interface AgencyClient {
  id: string
  agency_id: string
  // ...
}

export interface AgencyProject {
  id: string
  client_id: string
  // ...
}

export enum AgencyMemberRole {
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer'
}
```

**Usage:**
```typescript
import { AgencyClient, AgencyProject, AgencyMemberRole } from '@/types/agency.types'

const client: AgencyClient = { ... }
const project: AgencyProject = { ... }
```

---

### Strategy 3: Separate File

Keep existing types and agency types in separate files:

```typescript
// src/types/main-app.types.ts
export interface Client { ... }  // Your existing type
export interface Project { ... } // Your existing type

// src/types/agency.types.ts
export interface AgencyClient { ... }  // Agency module type
export interface AgencyProject { ... } // Agency module type
```

**Usage:**
```typescript
// Use explicit imports
import { Client as MainAppClient } from '@/types/main-app.types'
import { Client as AgencyClient } from '@/types/agency.types'

const mainClient: MainAppClient = { ... }
const agencyClient: AgencyClient = { ... }
```

---

## ✅ TYPE SAFETY CHECKLIST

Before deploying, verify type integration:

- [ ] `agency.types.ts` copied to Main App
- [ ] `database.types.ts` generated from database
- [ ] Supabase client uses `Database` type
- [ ] All CRUD functions use Input types
- [ ] All API responses use proper types
- [ ] Enums used instead of string literals
- [ ] Type guards implemented for runtime checks
- [ ] No naming conflicts with existing types
- [ ] TypeScript compilation passes with no errors
- [ ] IDE auto-completion works for all types

---

## 📚 RELATED DOCUMENTATION

- **`MERGE_STRATEGY.md`** - Integration plan
- **`DATABASE_SCHEMA.md`** - Database structure
- **`ENV_VARIABLES.md`** - Environment configuration
- **`API_SURFACE.md`** - API endpoints and usage

---

## 📞 EXTERNAL RESOURCES

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [Supabase TypeScript Support](https://supabase.com/docs/guides/api/generating-types)
- [Type Guards in TypeScript](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#using-type-predicates)

---

**Type Definitions Location:** `/src/types/agency.types.ts`
**Auto-Generated Types:** `/src/types/database.types.ts`
**TypeScript Version:** 5.3.3+
