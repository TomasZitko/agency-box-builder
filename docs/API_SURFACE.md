# 🌐 API SURFACE DOCUMENTATION

**Document Version:** 1.0
**Last Updated:** 2025-01-15
**API Type:** Supabase REST API + Edge Functions

---

## 📋 EXECUTIVE SUMMARY

This document maps out the **complete API surface** of the Agency Module. Since this is a Supabase-based backend, the API consists of:

1. **Supabase REST API** - Auto-generated CRUD endpoints for all tables
2. **RPC Functions** - Custom PostgreSQL functions callable via API
3. **Edge Functions** - Serverless Deno functions for complex operations
4. **Realtime Subscriptions** - WebSocket-based real-time updates

**Base URL Format:** `https://{project-ref}.supabase.co`

**Authentication:** All requests use JWT tokens (obtained via `supabase.auth.signIn()`)

---

## 🗂️ TABLE OF CONTENTS

- [Supabase REST API Endpoints](#supabase-rest-api-endpoints)
- [RPC Functions](#rpc-functions)
- [Edge Functions](#edge-functions)
- [Realtime Subscriptions](#realtime-subscriptions)
- [Authentication Endpoints](#authentication-endpoints)
- [Error Handling](#error-handling)

---

## 🔌 SUPABASE REST API ENDPOINTS

Supabase automatically generates REST endpoints for all tables. All endpoints follow this pattern:

**Base URL:** `https://{project-ref}.supabase.co/rest/v1/{table}`

**Headers Required:**
```http
apikey: {SUPABASE_ANON_KEY}
Authorization: Bearer {JWT_TOKEN}  # After authentication
Content-Type: application/json
```

---

### 1. `/agencies` - Agency Management

#### GET `/rest/v1/agencies`
**Description:** Retrieve agency information (RLS: returns only your agency)

**Request:**
```typescript
const { data, error } = await supabase
  .from('agencies')
  .select('*')
  .single()  // Returns single agency (user can only access their own)
```

**Response:**
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "Acme Digital Agency",
  "branding_config": {
    "logo_url": "https://example.com/logo.png",
    "primary_color": "#0066CC",
    "secondary_color": "#FF5733"
  },
  "stripe_connect_id": "acct_1234567890",
  "created_at": "2025-01-15T10:00:00Z",
  "updated_at": "2025-01-15T10:00:00Z"
}
```

**Curl Example:**
```bash
curl "https://{PROJECT_REF}.supabase.co/rest/v1/agencies?select=*" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

**RLS Policy:** User must be member of agency (via `agency_members`)

---

#### PATCH `/rest/v1/agencies`
**Description:** Update agency settings (Admin only)

**Request:**
```typescript
const { data, error } = await supabase
  .from('agencies')
  .update({
    name: 'New Agency Name',
    branding_config: {
      logo_url: 'https://new-logo.png',
      primary_color: '#FF0000'
    }
  })
  .eq('id', agencyId)
  .select()
```

**Curl Example:**
```bash
curl -X PATCH "https://{PROJECT_REF}.supabase.co/rest/v1/agencies?id=eq.{AGENCY_ID}" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Agency Name",
    "branding_config": {"primary_color": "#FF0000"}
  }'
```

**RLS Policy:** User must be admin of agency

---

### 2. `/clients` - Client Management

#### GET `/rest/v1/clients`
**Description:** List all clients for your agency

**Request:**
```typescript
const { data, error } = await supabase
  .from('clients')
  .select('*')
  .order('created_at', { ascending: false })
```

**Query Parameters:**
- `select=*` - Fields to return
- `order=created_at.desc` - Sorting
- `limit=10` - Pagination limit
- `offset=0` - Pagination offset

**Response:**
```json
[
  {
    "id": "456e7890-e12b-34d5-a678-901234567890",
    "agency_id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "John Doe",
    "email": "john@example.com",
    "metadata": {
      "phone": "+1-555-0123",
      "company": "Acme Corp",
      "industry": "Technology"
    },
    "created_at": "2025-01-15T11:00:00Z",
    "updated_at": "2025-01-15T11:00:00Z"
  }
]
```

**Filtering Examples:**
```typescript
// Search by name
const { data } = await supabase
  .from('clients')
  .select('*')
  .ilike('name', '%john%')

// Filter by email domain
const { data } = await supabase
  .from('clients')
  .select('*')
  .ilike('email', '%@acme.com')

// Metadata filtering (JSONB)
const { data } = await supabase
  .from('clients')
  .select('*')
  .eq('metadata->>industry', 'Technology')
```

**RLS Policy:** User must be member of agency

---

#### POST `/rest/v1/clients`
**Description:** Create new client (Admin/Member only)

**Request:**
```typescript
const { data, error } = await supabase
  .from('clients')
  .insert({
    name: 'Jane Smith',
    email: 'jane@example.com',
    metadata: {
      phone: '+1-555-9876',
      company: 'Tech Startup Inc',
      industry: 'SaaS'
    }
  })
  .select()
  .single()
```

**Curl Example:**
```bash
curl -X POST "https://{PROJECT_REF}.supabase.co/rest/v1/clients" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jane Smith",
    "email": "jane@example.com",
    "metadata": {"company": "Tech Startup Inc"}
  }'
```

**Note:** `agency_id` is automatically set by RLS policy (uses `get_agency_id()`)

**RLS Policy:** User must be admin or member

---

#### PATCH `/rest/v1/clients`
**Description:** Update client information (Admin only)

**Request:**
```typescript
const { data, error } = await supabase
  .from('clients')
  .update({
    name: 'John Doe Updated',
    metadata: {
      ...existingMetadata,
      notes: 'VIP client - priority support'
    }
  })
  .eq('id', clientId)
  .select()
```

**RLS Policy:** User must be admin

---

#### DELETE `/rest/v1/clients`
**Description:** Delete client (Admin only)

**Request:**
```typescript
const { error } = await supabase
  .from('clients')
  .delete()
  .eq('id', clientId)
```

**Warning:** Cascades to delete all `agency_projects` for this client!

**RLS Policy:** User must be admin

---

### 3. `/agency_projects` - Project Management

#### GET `/rest/v1/agency_projects`
**Description:** List all projects for your agency

**Request:**
```typescript
const { data, error } = await supabase
  .from('agency_projects')
  .select('*')
  .order('created_at', { ascending: false })
```

**Response:**
```json
[
  {
    "id": "789e0123-e45b-67d8-a901-234567890123",
    "client_id": "456e7890-e12b-34d5-a678-901234567890",
    "agency_id": "123e4567-e89b-12d3-a456-426614174000",
    "ai_prompt": "Create a modern SaaS landing page",
    "status": "live",
    "storage_path": "websites/789e0123/build-20250115",
    "generated_url": "https://generated-sites.example.com/789e0123/index.html",
    "metadata": {
      "generation_started_at": "2025-01-15T12:00:00Z",
      "generation_completed_at": "2025-01-15T12:02:15Z",
      "generation_duration_ms": 135000,
      "ai_model_used": "claude-3-sonnet",
      "template_used": "modern-saas"
    },
    "created_at": "2025-01-15T12:00:00Z",
    "updated_at": "2025-01-15T12:02:15Z"
  }
]
```

**Advanced Queries:**

**Get projects with client details (JOIN):**
```typescript
const { data, error } = await supabase
  .from('agency_projects')
  .select(`
    *,
    clients (
      id,
      name,
      email
    )
  `)
  .order('created_at', { ascending: false })
```

**Filter by status:**
```typescript
const { data } = await supabase
  .from('agency_projects')
  .select('*')
  .eq('status', 'live')
```

**Filter by client:**
```typescript
const { data } = await supabase
  .from('agency_projects')
  .select('*')
  .eq('client_id', clientId)
```

**Count projects by status:**
```typescript
const { count } = await supabase
  .from('agency_projects')
  .select('*', { count: 'exact', head: true })
  .eq('status', 'live')
```

**RLS Policy:** User must be member of agency

---

#### POST `/rest/v1/agency_projects`
**Description:** Create new project (triggers AI generation)

**Request:**
```typescript
const { data, error } = await supabase
  .from('agency_projects')
  .insert({
    client_id: clientId,
    ai_prompt: 'Create a professional portfolio website for a photographer',
    metadata: {
      template_preference: 'modern',
      color_scheme: 'dark'
    }
  })
  .select()
  .single()
```

**What Happens:**
1. Row inserted with `status='pending'`
2. Trigger `on_project_created` fires
3. Status updated to `status='generating'`
4. PostgreSQL NOTIFY sent to edge function
5. Edge function processes AI generation
6. Status updated to `status='live'` or `status='failed'`

**RLS Policy:** User must be admin or member

---

#### PATCH `/rest/v1/agency_projects`
**Description:** Update project (Admin/Member only)

**Request:**
```typescript
const { data, error } = await supabase
  .from('agency_projects')
  .update({
    ai_prompt: 'Updated prompt: Create a minimalist portfolio',
    metadata: {
      ...existingMetadata,
      updated_by: userId
    }
  })
  .eq('id', projectId)
  .select()
```

**RLS Policy:** User must be admin or member

---

### 4. `/agency_members` - Team Management

#### GET `/rest/v1/agency_members`
**Description:** List team members

**Request:**
```typescript
const { data, error } = await supabase
  .from('agency_members')
  .select(`
    *,
    user:user_id (
      email,
      created_at
    )
  `)
  .order('created_at', { ascending: true })
```

**Response:**
```json
[
  {
    "id": "abc123...",
    "agency_id": "123e4567...",
    "user_id": "user123...",
    "role": "admin",
    "created_at": "2025-01-15T10:00:00Z",
    "updated_at": "2025-01-15T10:00:00Z",
    "user": {
      "email": "owner@agency.com",
      "created_at": "2025-01-15T09:55:00Z"
    }
  }
]
```

**Note:** Joins with `auth.users` to get email

**RLS Policy:** User must be member of agency

---

#### POST `/rest/v1/agency_members`
**Description:** Add team member (Admin only)

**Request:**
```typescript
const { data, error } = await supabase
  .from('agency_members')
  .insert({
    user_id: newUserId,  // User must already exist in auth.users
    role: 'member'
  })
  .select()
```

**Valid Roles:** `admin`, `member`, `viewer`

**RLS Policy:** User must be admin

---

#### PATCH `/rest/v1/agency_members`
**Description:** Update team member role (Admin only)

**Request:**
```typescript
const { data, error } = await supabase
  .from('agency_members')
  .update({ role: 'admin' })
  .eq('id', memberId)
  .select()
```

**RLS Policy:** User must be admin

---

#### DELETE `/rest/v1/agency_members`
**Description:** Remove team member (Admin only)

**Request:**
```typescript
const { error } = await supabase
  .from('agency_members')
  .delete()
  .eq('id', memberId)
```

**RLS Policy:** User must be admin

---

## 🔧 RPC FUNCTIONS

**Endpoint:** `POST /rest/v1/rpc/{function_name}`

RPC functions are custom PostgreSQL functions callable via API.

---

### 1. `get_agency_id()` - Get Current User's Agency

**Description:** Returns the UUID of the agency the current user belongs to.

**Request:**
```typescript
const { data, error } = await supabase.rpc('get_agency_id')
```

**Response:**
```json
"123e4567-e89b-12d3-a456-426614174000"
```

**Curl Example:**
```bash
curl -X POST "https://{PROJECT_REF}.supabase.co/rest/v1/rpc/get_agency_id" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

**Use Case:** Manually filter queries by agency
```typescript
const agencyId = await supabase.rpc('get_agency_id')
// Use agencyId in application logic
```

---

### 2. `get_user_role()` - Get Current User's Role

**Description:** Returns the role of the current user in their agency.

**Request:**
```typescript
const { data, error } = await supabase.rpc('get_user_role')
```

**Response:**
```json
"admin"
```

**Possible Values:** `"admin"`, `"member"`, `"viewer"`, `null` (if not member)

**Curl Example:**
```bash
curl -X POST "https://{PROJECT_REF}.supabase.co/rest/v1/rpc/get_user_role" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

**Use Case:** Client-side permission checks
```typescript
const role = await supabase.rpc('get_user_role')

if (role === 'admin') {
  // Show admin UI
} else if (role === 'member') {
  // Show member UI
} else {
  // Show viewer UI
}
```

---

### 3. `complete_project_generation()` - Update Project After AI

**Description:** Updates project status and metadata after AI generation completes. **Called by edge functions only** (requires service role key).

**Parameters:**
- `p_project_id` (UUID) - Project ID
- `p_status` (TEXT) - New status: `'live'` or `'failed'`
- `p_generated_url` (TEXT, optional) - URL of generated website
- `p_storage_path` (TEXT, optional) - Storage path
- `p_metadata` (JSONB, optional) - Additional metadata

**Request:**
```typescript
const { data, error } = await supabase.rpc('complete_project_generation', {
  p_project_id: '789e0123-e45b-67d8-a901-234567890123',
  p_status: 'live',
  p_generated_url: 'https://generated-sites.example.com/789e0123/index.html',
  p_storage_path: 'websites/789e0123/build-20250115',
  p_metadata: {
    ai_model_used: 'claude-3-sonnet',
    template_used: 'modern-saas',
    generation_duration_ms: 135000
  }
})
```

**Response:**
```json
{
  "id": "789e0123-e45b-67d8-a901-234567890123",
  "status": "live",
  "generated_url": "https://generated-sites.example.com/789e0123/index.html",
  "storage_path": "websites/789e0123/build-20250115",
  "metadata": {
    "generation_started_at": "2025-01-15T12:00:00Z",
    "generation_completed_at": "2025-01-15T12:02:15Z",
    "ai_model_used": "claude-3-sonnet",
    "template_used": "modern-saas",
    "generation_duration_ms": 135000
  },
  "updated_at": "2025-01-15T12:02:15Z"
}
```

**Security:** Function uses `SECURITY DEFINER` (bypasses RLS)

**Typical Usage:** Only called from edge functions, not client-side

---

## ⚡ EDGE FUNCTIONS

**Base URL:** `https://{project-ref}.supabase.co/functions/v1/{function-name}`

Edge functions are serverless Deno functions for complex operations.

---

### 1. `ai-website-generator` - Generate Website with AI

**Endpoint:** `POST /functions/v1/ai-website-generator`

**Description:** Triggers AI-powered website generation for a project.

**Headers:**
```http
Content-Type: application/json
Authorization: Bearer {ANON_KEY}  # Optional (function has auth disabled)
```

**Request Body:**
```json
{
  "project_id": "789e0123-e45b-67d8-a901-234567890123"
}
```

**Request Example:**
```typescript
const { data, error } = await supabase.functions.invoke('ai-website-generator', {
  body: {
    project_id: projectId
  }
})
```

**Curl Example:**
```bash
curl -X POST "https://{PROJECT_REF}.supabase.co/functions/v1/ai-website-generator" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer {ANON_KEY}" \
  -d '{
    "project_id": "789e0123-e45b-67d8-a901-234567890123"
  }'
```

**Success Response:**
```json
{
  "success": true,
  "project_id": "789e0123-e45b-67d8-a901-234567890123",
  "generated_url": "https://generated-sites.example.com/789e0123/index.html",
  "storage_path": "websites/789e0123/build-20250115"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Project not found"
}
```

**Status Codes:**
- `200` - Success or handled error (check `success` field)
- `400` - Invalid request
- `500` - Server error

**Processing Flow:**
1. Receives `project_id`
2. Fetches project from database
3. Validates project exists and is `pending` or `generating`
4. Updates status to `generating`
5. Calls AI generation (currently mocked with 2-second delay)
6. Updates project with results via `complete_project_generation()`
7. Returns success response

**Note:** Currently uses mock AI generation (2-second delay). Replace with real AI service (OpenAI, Anthropic, etc.) in production.

**Automatic Trigger:** This function is also triggered automatically when a project is created (via PostgreSQL NOTIFY/LISTEN). You can call it manually to retry failed generations.

---

## 📡 REALTIME SUBSCRIPTIONS

Supabase provides WebSocket-based real-time updates for all tables.

### Subscribe to Project Status Changes

**Use Case:** Monitor project generation in real-time

**Request:**
```typescript
const channel = supabase
  .channel('project-updates')
  .on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'agency_projects',
      filter: `id=eq.${projectId}`
    },
    (payload) => {
      console.log('Project updated:', payload.new)

      if (payload.new.status === 'live') {
        console.log('Website is live!', payload.new.generated_url)
      } else if (payload.new.status === 'failed') {
        console.log('Generation failed:', payload.new.metadata?.error_message)
      }
    }
  )
  .subscribe()

// Cleanup
channel.unsubscribe()
```

**Payload Structure:**
```typescript
{
  eventType: 'UPDATE',
  new: {
    id: '789e0123...',
    status: 'live',
    generated_url: 'https://...',
    metadata: {...},
    updated_at: '2025-01-15T12:02:15Z'
  },
  old: {
    status: 'generating',
    ...
  }
}
```

---

### Subscribe to New Clients

**Use Case:** Real-time client list updates

**Request:**
```typescript
const channel = supabase
  .channel('client-updates')
  .on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'clients'
    },
    (payload) => {
      console.log('New client added:', payload.new)
      // Update UI to show new client
    }
  )
  .subscribe()
```

---

### Subscribe to All Agency Data

**Use Case:** Dashboard with real-time updates

**Request:**
```typescript
const channel = supabase
  .channel('agency-dashboard')
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'clients' },
    (payload) => console.log('Client change:', payload)
  )
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'agency_projects' },
    (payload) => console.log('Project change:', payload)
  )
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'agency_members' },
    (payload) => console.log('Team change:', payload)
  )
  .subscribe()
```

**Events:**
- `INSERT` - New row created
- `UPDATE` - Row updated
- `DELETE` - Row deleted
- `*` - All events

---

## 🔐 AUTHENTICATION ENDPOINTS

**Base URL:** `https://{project-ref}.supabase.co/auth/v1`

Authentication is handled by Supabase Auth. The Agency Module automatically creates an agency when a user signs up with `type: 'agency'` metadata.

### Sign Up Agency

**Request:**
```typescript
const { data, error } = await supabase.auth.signUp({
  email: 'owner@agency.com',
  password: 'SecurePassword123!',
  options: {
    data: {
      type: 'agency',  // ← Triggers agency creation
      agency_name: 'Digital Solutions Inc',
      branding_config: {
        primary_color: '#0066CC',
        secondary_color: '#FF5733'
      }
    }
  }
})
```

**What Happens:**
1. User created in `auth.users`
2. Trigger `on_auth_user_created_agency` fires
3. Agency created in `agencies` table
4. `agency_members` row created with `role='admin'`

**Response:**
```json
{
  "user": {
    "id": "user123...",
    "email": "owner@agency.com",
    "user_metadata": {
      "type": "agency",
      "agency_name": "Digital Solutions Inc"
    }
  },
  "session": {
    "access_token": "eyJ...",
    "refresh_token": "...",
    "expires_in": 3600
  }
}
```

---

### Sign In

**Request:**
```typescript
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'owner@agency.com',
  password: 'SecurePassword123!'
})
```

**Response:**
```json
{
  "user": { "id": "user123...", "email": "owner@agency.com" },
  "session": { "access_token": "eyJ...", "expires_in": 3600 }
}
```

---

### Sign Out

**Request:**
```typescript
const { error } = await supabase.auth.signOut()
```

---

### Get Current Session

**Request:**
```typescript
const { data: { session } } = await supabase.auth.getSession()
```

**Response:**
```json
{
  "session": {
    "user": { "id": "user123...", "email": "owner@agency.com" },
    "access_token": "eyJ...",
    "expires_at": 1705329600
  }
}
```

---

## ❌ ERROR HANDLING

### Standard Error Response Format

```json
{
  "code": "PGRST301",
  "details": "Failing row contains (...)",
  "hint": "Ensure user is authenticated",
  "message": "new row violates row-level security policy"
}
```

### Common Error Codes

| Code | Description | Solution |
|------|-------------|----------|
| `PGRST301` | RLS policy violation | User not authenticated or lacks permission |
| `23503` | Foreign key violation | Referenced record doesn't exist |
| `23505` | Unique constraint violation | Record already exists (e.g., duplicate email) |
| `42501` | Insufficient privilege | User doesn't have required role |
| `42P01` | Table not found | Migration not applied or wrong table name |

### Error Handling Examples

```typescript
// Handle RLS errors
const { data, error } = await supabase.from('clients').insert({ name: 'Test' })

if (error) {
  if (error.code === 'PGRST301') {
    console.error('Permission denied. Check user role.')
  } else if (error.code === '23505') {
    console.error('Client already exists')
  } else {
    console.error('Unknown error:', error.message)
  }
}
```

---

## 📊 ANALYTICS QUERIES

### Dashboard Stats

**Get total counts:**
```typescript
const { data: stats } = await supabase.rpc('get_dashboard_stats')
```

**Manual query:**
```typescript
const [
  { count: clientCount },
  { count: projectCount },
  { count: liveProjectCount }
] = await Promise.all([
  supabase.from('clients').select('*', { count: 'exact', head: true }),
  supabase.from('agency_projects').select('*', { count: 'exact', head: true }),
  supabase.from('agency_projects').select('*', { count: 'exact', head: true }).eq('status', 'live')
])

const stats = { clientCount, projectCount, liveProjectCount }
```

---

### Projects by Status

```typescript
const { data } = await supabase
  .from('agency_projects')
  .select('status')
  .then(({ data }) => {
    const counts = data.reduce((acc, p) => {
      acc[p.status] = (acc[p.status] || 0) + 1
      return acc
    }, {})
    return counts
  })

// Result: { pending: 2, generating: 1, live: 15, failed: 1 }
```

---

### Top Clients by Project Count

```typescript
const { data } = await supabase
  .from('clients')
  .select(`
    id,
    name,
    agency_projects (count)
  `)

// Transform data
const topClients = data.map(client => ({
  id: client.id,
  name: client.name,
  projectCount: client.agency_projects[0].count
})).sort((a, b) => b.projectCount - a.projectCount)
```

---

## 🧪 TESTING ENDPOINTS

### Test Authentication
```bash
# Sign up
curl -X POST "https://{PROJECT_REF}.supabase.co/auth/v1/signup" \
  -H "apikey: {ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@agency.com",
    "password": "TestPass123!",
    "data": {"type": "agency", "agency_name": "Test Agency"}
  }'
```

### Test Agency Access
```bash
# Get agency (requires auth token from signup)
curl "https://{PROJECT_REF}.supabase.co/rest/v1/agencies?select=*" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

### Test RPC Function
```bash
curl -X POST "https://{PROJECT_REF}.supabase.co/rest/v1/rpc/get_user_role" \
  -H "apikey: {ANON_KEY}" \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

### Test Edge Function
```bash
curl -X POST "https://{PROJECT_REF}.supabase.co/functions/v1/ai-website-generator" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer {ANON_KEY}" \
  -d '{"project_id": "test-id"}'
```

---

## 🔗 SDK USAGE EXAMPLES

See `/examples/client-example.ts` for complete SDK usage examples including:
- Agency signup and authentication
- Client CRUD operations
- Project creation and AI generation
- Team management
- Analytics queries

---

## 📚 RELATED DOCUMENTATION

- **`MERGE_STRATEGY.md`** - Integration plan
- **`DATABASE_SCHEMA.md`** - Database structure and RLS policies
- **`ENV_VARIABLES.md`** - API credentials and secrets
- **`TYPES_SDK.md`** - TypeScript types for type-safe API calls

---

## 📞 EXTERNAL RESOURCES

- [Supabase REST API Documentation](https://supabase.com/docs/guides/api)
- [Supabase RPC Documentation](https://supabase.com/docs/guides/database/functions)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)
- [Supabase Realtime](https://supabase.com/docs/guides/realtime)

---

**API Reference Version:** 1.0
**Supabase Client Version:** @supabase/supabase-js@^2.39.3
