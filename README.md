# Agency Management Module

A standalone multi-tenant agency management system built with Supabase. This module allows agencies to sign up, manage clients, and generate AI-powered websites.

## 🏗️ Architecture Overview

This is a **standalone module** designed for eventual integration into a larger application. It implements a complete multi-tenant architecture with:

- **Row-Level Security (RLS)** for data isolation
- **Automated triggers** for business logic
- **Edge Functions** for AI website generation
- **TypeScript types** for type-safe development

## 📊 Database Schema

### Tables

#### `agencies`
Main tenant table storing agency information.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| name | TEXT | Agency name |
| branding_config | JSONB | Custom branding settings |
| stripe_connect_id | TEXT | Stripe Connect account ID |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

#### `clients`
Clients belonging to an agency.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| agency_id | UUID | Foreign key to agencies |
| name | TEXT | Client name |
| email | TEXT | Client email |
| metadata | JSONB | Additional client data |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

#### `agency_members`
Links users to agencies with roles.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| agency_id | UUID | Foreign key to agencies |
| user_id | UUID | Foreign key to auth.users |
| role | TEXT | Role: admin, member, or viewer |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

#### `agency_projects`
Website generation projects.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| client_id | UUID | Foreign key to clients |
| agency_id | UUID | Foreign key to agencies |
| ai_prompt | TEXT | AI generation prompt |
| status | TEXT | pending, generating, live, or failed |
| storage_path | TEXT | Path to generated files |
| generated_url | TEXT | URL of live website |
| metadata | JSONB | Generation metadata |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

## 🔐 Security (RLS Policies)

### Global Rules
- All tables have RLS enabled
- Users can only access data belonging to their agency
- Agency admins have additional permissions for management

### Helper Functions

#### `get_agency_id()`
Returns the current user's agency ID from JWT metadata or database lookup.

```sql
SELECT public.get_agency_id();
```

#### `get_user_role()`
Returns the current user's role within their agency.

```sql
SELECT public.get_user_role();
```

### Policy Examples

**Agencies**: Users can view and admins can update their own agency.

**Clients**: All agency members can view clients; admins and members can create; admins can update/delete.

**Projects**: Members can view and create; admins can delete.

## ⚡ Automated Triggers

### 1. Auto-Create Agency on Signup

When a user signs up with metadata `type: 'agency'`, the system automatically:
1. Creates a new agency record
2. Links the user as an admin in `agency_members`

**Example Signup Metadata:**
```json
{
  "type": "agency",
  "agency_name": "My Digital Agency",
  "branding_config": {
    "primary_color": "#0066CC",
    "logo_url": "https://example.com/logo.png"
  }
}
```

### 2. Trigger AI Generation on Project Creation

When a project is created with status `'pending'`:
1. Status automatically changes to `'generating'`
2. Notification is sent via `pg_notify` to trigger processing
3. Edge Function handles the actual generation

## 🚀 Edge Functions

### AI Website Generator

**Location:** `supabase/functions/ai-website-generator/`

**Purpose:** Mock AI website generation (replace with real AI later)

**Behavior:**
1. Receives project ID
2. Fetches project details from database
3. Simulates 2-second generation process
4. Updates project status to `'live'`
5. Sets mock `generated_url` and `storage_path`

**Invoke Manually:**
```bash
curl -X POST https://your-project.supabase.co/functions/v1/ai-website-generator \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -d '{"project_id": "uuid-here"}'
```

**Response:**
```json
{
  "success": true,
  "project_id": "uuid-here",
  "generated_url": "https://generated-sites.example.com/...",
  "storage_path": "websites/..."
}
```

## 📦 Installation & Setup

### Prerequisites
- Supabase CLI installed
- PostgreSQL 15+
- Deno (for Edge Functions)

### 1. Initialize Supabase Project

```bash
# Initialize Supabase (if not already done)
supabase init

# Link to your project
supabase link --project-ref your-project-ref
```

### 2. Run Database Migration

```bash
# Apply the schema migration
supabase db push

# Or run migration manually
psql -h your-db-host -U postgres -d postgres -f supabase/migrations/20250115000000_agency_module_schema.sql
```

### 3. Deploy Edge Function

```bash
# Deploy the AI generator function
supabase functions deploy ai-website-generator

# Set required environment variables
supabase secrets set SUPABASE_URL=your-project-url
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-key
```

### 4. Test the Setup

```bash
# Start local development
supabase start

# In another terminal, test the function
supabase functions serve ai-website-generator
```

## 🧪 Testing the Module

### 1. Create an Agency User

```javascript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// Sign up with agency metadata
const { data, error } = await supabase.auth.signUp({
  email: 'agency@example.com',
  password: 'secure-password',
  options: {
    data: {
      type: 'agency',
      agency_name: 'Test Agency',
      branding_config: {
        primary_color: '#0066CC'
      }
    }
  }
})

// Agency and agency_member records are created automatically!
```

### 2. Create a Client

```javascript
const { data: client, error } = await supabase
  .from('clients')
  .insert({
    name: 'John Doe',
    email: 'john@example.com',
    metadata: {
      company: 'Acme Corp',
      industry: 'Technology'
    }
  })
  .select()
  .single()
```

### 3. Generate a Website

```javascript
// Create a project (triggers AI generation automatically)
const { data: project, error } = await supabase
  .from('agency_projects')
  .insert({
    client_id: client.id,
    ai_prompt: 'Create a modern landing page for a SaaS product',
    status: 'pending'
  })
  .select()
  .single()

// Status will automatically change to 'generating'
// After ~2 seconds, status becomes 'live' with a generated_url
```

### 4. Monitor Project Status

```javascript
// Poll for updates
const { data: updatedProject } = await supabase
  .from('agency_projects')
  .select('*')
  .eq('id', project.id)
  .single()

console.log(updatedProject.status) // 'live'
console.log(updatedProject.generated_url) // Mock URL
```

## 📁 File Structure

```
agency-box-builder/
├── supabase/
│   ├── migrations/
│   │   └── 20250115000000_agency_module_schema.sql
│   ├── functions/
│   │   └── ai-website-generator/
│   │       ├── index.ts
│   │       └── deno.json
│   └── config.toml
├── src/
│   └── types/
│       └── agency.types.ts
└── README.md
```

## 🔄 Integration Workflow

When ready to integrate into your main application:

1. **Rename tables** (if needed) to avoid conflicts
2. **Merge migrations** into main database
3. **Update TypeScript imports** to point to your main types
4. **Replace mock AI function** with real generation service
5. **Configure webhooks** or message queue for production

## 🛠️ Development

### Local Development

```bash
# Start Supabase locally
supabase start

# Run Edge Function locally
supabase functions serve ai-website-generator

# Watch for changes
cd supabase/functions/ai-website-generator
deno task dev
```

### Database Changes

```bash
# Create a new migration
supabase migration new your_migration_name

# Reset local database
supabase db reset

# Generate TypeScript types
supabase gen types typescript --local > src/types/database.types.ts
```

## 🎯 Next Steps

### Replace Mock AI with Real Generation
Replace the mock function in `supabase/functions/ai-website-generator/index.ts` with:
- Real AI service (OpenAI, Anthropic, etc.)
- Website builder integration
- Static site generation
- CDN deployment

### Add Webhook Support
Instead of `pg_notify`, use:
- **pgmq** for message queue
- **pg_net** for HTTP webhooks
- **Supabase Realtime** for live updates

### Enhance Security
- Add rate limiting
- Implement API key management
- Add audit logging
- Configure custom JWT claims

## 📚 TypeScript Usage

```typescript
import type {
  Agency,
  Client,
  AgencyProject,
  CreateProjectInput,
  ProjectStatus,
  AgencyRole
} from './src/types/agency.types'

// Type-safe client creation
const newClient: CreateClientInput = {
  agency_id: 'uuid',
  name: 'John Doe',
  email: 'john@example.com',
  metadata: {
    company: 'Acme Corp'
  }
}

// Type-safe project creation
const newProject: CreateProjectInput = {
  client_id: 'uuid',
  agency_id: 'uuid',
  ai_prompt: 'Create a landing page'
}
```

## 🐛 Troubleshooting

### RLS Policy Issues
```sql
-- Check if user has agency_id
SELECT public.get_agency_id();

-- Check user role
SELECT public.get_user_role();

-- Temporarily disable RLS for debugging (NOT in production!)
ALTER TABLE public.agencies DISABLE ROW LEVEL SECURITY;
```

### Edge Function Errors
```bash
# View function logs
supabase functions logs ai-website-generator

# Test locally with verbose output
supabase functions serve ai-website-generator --debug
```

### Migration Issues
```bash
# Check migration status
supabase migration list

# Repair migration history
supabase db repair
```

## 📄 License

This module is part of the Agency Box Builder project.

## 🤝 Contributing

This is a standalone module designed for integration. When making changes:
1. Maintain backward compatibility
2. Update TypeScript types
3. Document all schema changes
4. Test RLS policies thoroughly

---

**Built with [Supabase](https://supabase.com)** 🚀
