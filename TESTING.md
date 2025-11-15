# Testing Guide for Agency Management Module

This guide provides comprehensive testing scenarios for the Agency Management Module.

## 🧪 Test Environment Setup

### 1. Start Local Supabase

```bash
# Start all Supabase services
supabase start

# You should see output with:
# - API URL: http://localhost:54321
# - DB URL: postgresql://postgres:postgres@localhost:54322/postgres
# - Studio URL: http://localhost:54323
# - Anon key: eyJhbG...
# - Service Role key: eyJhbG...
```

### 2. Apply Migrations

```bash
# Reset and apply all migrations
supabase db reset

# Or push migrations
supabase db push
```

### 3. Start Edge Functions

```bash
# Serve the AI generator function
supabase functions serve ai-website-generator
```

## 📋 Test Scenarios

### Test 1: Agency Auto-Creation on Signup

**Objective:** Verify that signing up with `type: 'agency'` metadata automatically creates an agency.

**Steps:**

1. Create a test file `test-signup.js`:

```javascript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'http://localhost:54321',
  'YOUR_ANON_KEY_FROM_SUPABASE_START'
)

async function testAgencySignup() {
  console.log('Testing agency signup...')

  // Sign up as an agency
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: 'test-agency@example.com',
    password: 'TestPassword123!',
    options: {
      data: {
        type: 'agency',
        agency_name: 'Test Digital Agency',
        branding_config: {
          primary_color: '#0066CC',
          logo_url: 'https://example.com/logo.png'
        }
      }
    }
  })

  if (authError) {
    console.error('❌ Signup failed:', authError)
    return
  }

  console.log('✅ User created:', authData.user.id)

  // Wait a moment for triggers to execute
  await new Promise(resolve => setTimeout(resolve, 1000))

  // Sign in
  const { data: session, error: signInError } = await supabase.auth.signInWithPassword({
    email: 'test-agency@example.com',
    password: 'TestPassword123!'
  })

  if (signInError) {
    console.error('❌ Sign in failed:', signInError)
    return
  }

  // Check if agency was created
  const { data: agencies, error: agencyError } = await supabase
    .from('agencies')
    .select('*')

  if (agencyError) {
    console.error('❌ Failed to fetch agencies:', agencyError)
    return
  }

  console.log('✅ Agencies found:', agencies.length)
  console.log('Agency details:', agencies[0])

  // Check if user is linked as admin
  const { data: members, error: memberError } = await supabase
    .from('agency_members')
    .select('*')

  if (memberError) {
    console.error('❌ Failed to fetch members:', memberError)
    return
  }

  console.log('✅ Agency members found:', members.length)
  console.log('Member role:', members[0].role)

  if (members[0].role === 'admin') {
    console.log('✅ TEST PASSED: User is agency admin')
  } else {
    console.error('❌ TEST FAILED: User is not admin')
  }
}

testAgencySignup()
```

2. Run the test:
```bash
node test-signup.js
```

**Expected Result:**
- User is created
- Agency record is created with name "Test Digital Agency"
- User is linked as 'admin' in agency_members

---

### Test 2: Row-Level Security Policies

**Objective:** Verify that users can only access their own agency's data.

**Steps:**

1. Create two agencies with different users
2. Try to access data from the other agency
3. Verify access is denied

```javascript
// test-rls.js
import { createClient } from '@supabase/supabase-js'

async function testRLS() {
  const supabaseUrl = 'http://localhost:54321'
  const anonKey = 'YOUR_ANON_KEY'

  // Create Agency 1
  const agency1 = createClient(supabaseUrl, anonKey)
  await agency1.auth.signUp({
    email: 'agency1@example.com',
    password: 'Password123!',
    options: { data: { type: 'agency', agency_name: 'Agency 1' } }
  })

  const { data: session1 } = await agency1.auth.signInWithPassword({
    email: 'agency1@example.com',
    password: 'Password123!'
  })

  // Create a client for Agency 1
  const { data: client1 } = await agency1
    .from('clients')
    .insert({ name: 'Client A', email: 'clienta@example.com' })
    .select()
    .single()

  console.log('✅ Agency 1 created client:', client1.id)

  // Create Agency 2
  const agency2 = createClient(supabaseUrl, anonKey)
  await agency2.auth.signUp({
    email: 'agency2@example.com',
    password: 'Password123!',
    options: { data: { type: 'agency', agency_name: 'Agency 2' } }
  })

  await agency2.auth.signInWithPassword({
    email: 'agency2@example.com',
    password: 'Password123!'
  })

  // Agency 2 tries to access Agency 1's client
  const { data: clientsFromAgency2 } = await agency2
    .from('clients')
    .select('*')
    .eq('id', client1.id)

  if (clientsFromAgency2.length === 0) {
    console.log('✅ TEST PASSED: Agency 2 cannot see Agency 1\'s clients')
  } else {
    console.error('❌ TEST FAILED: RLS policy breach!')
  }

  // Agency 2 can see their own data
  const { data: agency2Clients } = await agency2
    .from('clients')
    .select('*')

  console.log('✅ Agency 2 sees', agency2Clients.length, 'clients (should be 0)')
}

testRLS()
```

**Expected Result:**
- Agency 1 can create and view their own clients
- Agency 2 cannot see Agency 1's clients
- Each agency has isolated data access

---

### Test 3: Project Generation Workflow

**Objective:** Verify the complete project creation and AI generation flow.

**Steps:**

```javascript
// test-project-generation.js
import { createClient } from '@supabase/supabase-js'

async function testProjectGeneration() {
  const supabase = createClient(
    'http://localhost:54321',
    'YOUR_ANON_KEY'
  )

  // Sign up and create agency
  await supabase.auth.signUp({
    email: 'project-test@example.com',
    password: 'Password123!',
    options: { data: { type: 'agency', agency_name: 'Project Test Agency' } }
  })

  await supabase.auth.signInWithPassword({
    email: 'project-test@example.com',
    password: 'Password123!'
  })

  // Create a client
  const { data: client } = await supabase
    .from('clients')
    .insert({ name: 'Test Client', email: 'client@example.com' })
    .select()
    .single()

  console.log('✅ Client created:', client.id)

  // Create a project (this triggers the AI generation)
  const { data: project } = await supabase
    .from('agency_projects')
    .insert({
      client_id: client.id,
      ai_prompt: 'Create a modern landing page for a SaaS product with pricing section',
      status: 'pending'
    })
    .select()
    .single()

  console.log('✅ Project created:', project.id)
  console.log('Initial status:', project.status)

  // Manually trigger the edge function (normally triggered by webhook)
  const response = await fetch('http://localhost:54321/functions/v1/ai-website-generator', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${supabase.auth.session().access_token}`
    },
    body: JSON.stringify({ project_id: project.id })
  })

  const result = await response.json()
  console.log('Edge function result:', result)

  // Poll for status change
  let attempts = 0
  let updatedProject = null

  while (attempts < 10) {
    await new Promise(resolve => setTimeout(resolve, 500))

    const { data } = await supabase
      .from('agency_projects')
      .select('*')
      .eq('id', project.id)
      .single()

    if (data.status === 'live') {
      updatedProject = data
      break
    }

    attempts++
  }

  if (updatedProject && updatedProject.status === 'live') {
    console.log('✅ TEST PASSED: Project status is "live"')
    console.log('Generated URL:', updatedProject.generated_url)
    console.log('Storage Path:', updatedProject.storage_path)
    console.log('Metadata:', updatedProject.metadata)
  } else {
    console.error('❌ TEST FAILED: Project did not complete')
  }
}

testProjectGeneration()
```

**Expected Result:**
- Project is created with status 'generating'
- Edge function processes the project (2 second delay)
- Status changes to 'live'
- `generated_url` and `storage_path` are populated
- Metadata includes generation details

---

### Test 4: Helper Functions

**Objective:** Test `get_agency_id()` and `get_user_role()` functions.

```sql
-- Run in Supabase SQL Editor or psql

-- First, sign in as an agency user, then run:

-- Test get_agency_id()
SELECT public.get_agency_id();
-- Should return your agency UUID

-- Test get_user_role()
SELECT public.get_user_role();
-- Should return 'admin' for the agency creator

-- Verify the result matches your agency_members record
SELECT * FROM public.agency_members WHERE user_id = auth.uid();
```

**Expected Result:**
- `get_agency_id()` returns the correct UUID
- `get_user_role()` returns 'admin' for the agency creator

---

### Test 5: Permission Tests

**Objective:** Verify role-based permissions work correctly.

```javascript
// test-permissions.js
async function testPermissions() {
  // Create an agency with admin
  const admin = createClient(url, key)
  await admin.auth.signUp({
    email: 'admin@example.com',
    password: 'Password123!',
    options: { data: { type: 'agency', agency_name: 'Permission Test Agency' } }
  })

  await admin.auth.signInWithPassword({
    email: 'admin@example.com',
    password: 'Password123!'
  })

  // Get agency ID
  const { data: agencies } = await admin.from('agencies').select('id').single()
  const agencyId = agencies.id

  // Admin creates a regular member
  // First, create the user
  // (In production, you'd use server-side admin API)

  // Admin can create clients
  const { data: client, error: clientError } = await admin
    .from('clients')
    .insert({ name: 'Test Client', email: 'test@example.com' })
    .select()
    .single()

  if (clientError) {
    console.error('❌ Admin could not create client:', clientError)
  } else {
    console.log('✅ Admin created client')
  }

  // Admin can delete clients
  const { error: deleteError } = await admin
    .from('clients')
    .delete()
    .eq('id', client.id)

  if (deleteError) {
    console.error('❌ Admin could not delete client:', deleteError)
  } else {
    console.log('✅ Admin deleted client')
  }
}
```

---

## 🔍 Manual Testing Checklist

- [ ] Agency auto-creation on signup works
- [ ] Agency member relationship is created
- [ ] RLS prevents cross-agency data access
- [ ] Admin can create/update/delete clients
- [ ] Members can view but not delete clients
- [ ] Project creation triggers status change to 'generating'
- [ ] Edge function completes successfully
- [ ] Project status changes to 'live'
- [ ] Generated URL and storage path are populated
- [ ] Metadata includes generation details
- [ ] `get_agency_id()` returns correct value
- [ ] `get_user_role()` returns correct role
- [ ] Timestamps auto-update on record changes

## 🐞 Debugging Tips

### View Postgres Logs

```bash
supabase logs db
```

### View Edge Function Logs

```bash
supabase functions logs ai-website-generator --tail
```

### Direct Database Access

```bash
# Connect to local database
psql postgresql://postgres:postgres@localhost:54322/postgres

# Check if triggers exist
\df public.handle_*

# Check RLS policies
SELECT * FROM pg_policies WHERE tablename = 'agencies';

# View recent notifications
LISTEN project_generation;
```

### Reset Everything

```bash
# Complete reset
supabase db reset

# This will:
# - Drop all tables
# - Reapply migrations
# - Clear all data
```

## 📊 Performance Testing

### Load Test Project Creation

```javascript
// Create 100 projects rapidly
async function loadTest() {
  const promises = []

  for (let i = 0; i < 100; i++) {
    promises.push(
      supabase.from('agency_projects').insert({
        client_id: clientId,
        ai_prompt: `Test prompt ${i}`,
        status: 'pending'
      })
    )
  }

  await Promise.all(promises)
  console.log('Created 100 projects')
}
```

---

## ✅ Success Criteria

All tests should:
1. Complete without errors
2. Respect RLS policies
3. Trigger appropriate database actions
4. Return expected data structures
5. Complete in reasonable time (<5s per test)

If any test fails, check:
- Migration was applied correctly
- RLS is enabled on all tables
- Triggers are active
- Edge function is running
- Environment variables are set
