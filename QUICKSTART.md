# Quick Start Guide

Get the Agency Management Module running in 5 minutes.

## Prerequisites

```bash
# Install Supabase CLI
brew install supabase/tap/supabase

# Or with npm
npm install -g supabase

# Verify installation
supabase --version
```

## Setup Steps

### 1. Start Supabase Locally

```bash
# Initialize Supabase (if needed)
supabase init

# Start all services
supabase start
```

You'll see output like:
```
API URL: http://localhost:54321
DB URL: postgresql://postgres:postgres@localhost:54322/postgres
Studio URL: http://localhost:54323
anon key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
service_role key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 2. Apply Database Schema

```bash
# Reset DB and apply migration
supabase db reset

# Or push migration
supabase db push
```

### 3. Deploy Edge Function

```bash
# Deploy the AI generator
supabase functions deploy ai-website-generator

# Or serve locally for development
supabase functions serve ai-website-generator
```

### 4. Open Supabase Studio

Visit http://localhost:54323 in your browser to:
- View tables
- Run SQL queries
- Test authentication
- Monitor logs

## Test the Module

### Option 1: Using the Web Interface

1. Open Studio at http://localhost:54323
2. Go to Authentication → Users
3. Click "Add User"
4. In the metadata field, add:
   ```json
   {
     "type": "agency",
     "agency_name": "Test Agency"
   }
   ```
5. Check the `agencies` and `agency_members` tables - they should auto-populate!

### Option 2: Using JavaScript/TypeScript

Create a test file `test.js`:

```javascript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'http://localhost:54321',
  'YOUR_ANON_KEY_FROM_SUPABASE_START'
)

// Sign up as an agency
const { data, error } = await supabase.auth.signUp({
  email: 'test@agency.com',
  password: 'TestPassword123!',
  options: {
    data: {
      type: 'agency',
      agency_name: 'My Test Agency'
    }
  }
})

console.log('User created:', data.user.id)

// Sign in
await supabase.auth.signInWithPassword({
  email: 'test@agency.com',
  password: 'TestPassword123!'
})

// Create a client
const { data: client } = await supabase
  .from('clients')
  .insert({ name: 'John Doe', email: 'john@example.com' })
  .select()
  .single()

console.log('Client created:', client.id)

// Create a project
const { data: project } = await supabase
  .from('agency_projects')
  .insert({
    client_id: client.id,
    ai_prompt: 'Create a modern landing page'
  })
  .select()
  .single()

console.log('Project created:', project.id)
console.log('Status:', project.status) // Should be 'generating'
```

Run it:
```bash
node test.js
```

### Option 3: Using SQL

Open Studio → SQL Editor and run:

```sql
-- Create a test user (simulating signup)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_user_meta_data,
  created_at,
  updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'sql-test@agency.com',
  crypt('password123', gen_salt('bf')),
  NOW(),
  '{"type": "agency", "agency_name": "SQL Test Agency"}'::jsonb,
  NOW(),
  NOW()
);

-- Check if agency was auto-created
SELECT * FROM public.agencies;

-- Check if member was auto-linked
SELECT * FROM public.agency_members;
```

## Common Commands

```bash
# View logs
supabase logs db

# View function logs
supabase functions logs ai-website-generator

# Reset everything
supabase db reset

# Stop Supabase
supabase stop

# Generate TypeScript types
supabase gen types typescript --local > src/types/database.types.ts
```

## What to Check

After setup, verify:

✅ **Tables exist**: agencies, clients, agency_members, agency_projects
✅ **RLS is enabled**: All tables should show "RLS enabled" in Studio
✅ **Triggers exist**: `on_auth_user_created_agency`, `on_project_created`
✅ **Edge function deployed**: Check Functions tab in Studio
✅ **Policies active**: View in Studio → Table → Policies

## Troubleshooting

**Migration fails?**
```bash
supabase db reset
```

**Function not deploying?**
```bash
# Check for errors
supabase functions serve ai-website-generator --debug
```

**Can't see data?**
- Make sure you're signed in as the correct user
- Check RLS policies are correct
- Try with service role key temporarily for debugging

**Triggers not firing?**
```bash
# Check trigger status
supabase db reset

# View database logs
supabase logs db --tail
```

## Next Steps

1. **Read the full README**: See [README.md](./README.md)
2. **Run tests**: See [TESTING.md](./TESTING.md)
3. **View examples**: Check `examples/` directory
4. **Customize**: Modify schema, add fields, update branding

## Production Deployment

When ready for production:

```bash
# Link to your Supabase project
supabase link --project-ref YOUR_PROJECT_REF

# Push migrations
supabase db push

# Deploy functions
supabase functions deploy ai-website-generator

# Set secrets
supabase secrets set CUSTOM_SECRET=value
```

## Support

- 📖 [Full Documentation](./README.md)
- 🧪 [Testing Guide](./TESTING.md)
- 💻 [Code Examples](./examples/)
- 🗄️ [SQL Queries](./examples/example-queries.sql)

---

**Ready in 5 minutes!** ⚡
