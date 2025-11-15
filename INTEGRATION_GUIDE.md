# 🚀 Agency Module → Main App Integration Guide

This comprehensive guide will walk you through merging the **Agency Module** into your existing **B2C Website Builder** to create a **Unified Platform**.

---

## 📋 Overview

**What we're building:**
- **B2C Users** (role: `user`) → Continue using `/app/dashboard`
- **Agency Users** (role: `agency`) → Access `/app/agency/dashboard`
- **Unified AI Generation** → Smart routing based on user context
- **Database Merge** → Single schema supporting both use cases

---

## 🗂️ Table of Contents

1. [Prerequisites](#prerequisites)
2. [Database Migration](#database-migration)
3. [Frontend Integration](#frontend-integration)
4. [Middleware Setup](#middleware-setup)
5. [AI Generation Update](#ai-generation-update)
6. [File Structure](#file-structure)
7. [Testing & Verification](#testing--verification)
8. [Deployment](#deployment)

---

## ✅ Prerequisites

Before starting, ensure you have:

- ✅ Existing Next.js app with Supabase integration
- ✅ A `websites` table in your database with at least: `id`, `user_id`, `name`, `url`, `created_at`
- ✅ Working AI generation system (to be updated)
- ✅ Supabase CLI installed: `npm install -g supabase`

---

## 🗄️ Database Migration

### Step 1: Review Your Current `websites` Table

First, check your existing `websites` table structure:

```sql
-- Run this in Supabase SQL Editor
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'websites';
```

**Expected columns:**
- `id` (UUID)
- `user_id` (UUID) - References auth.users
- `name` (TEXT)
- `url` (TEXT)
- `status` (TEXT) - Optional
- `created_at` (TIMESTAMPTZ)

### Step 2: Apply the Merge Migration

The migration file has already been created at:
```
/supabase/migrations/20250115100000_merge_agency_into_main_app.sql
```

**What this migration does:**

1. ✅ Creates 4 new tables: `agencies`, `clients`, `agency_members`, `agency_projects`
2. ✅ Adds `agency_id` and `client_id` columns to `websites` (nullable)
3. ✅ Adds a computed column `context_type` ('b2c' or 'agency')
4. ✅ Creates helper functions: `get_agency_id()`, `get_user_role()`, `get_user_type()`
5. ✅ Sets up RLS policies for multi-tenant isolation
6. ✅ Updates existing RLS policies for `websites` to support both contexts
7. ✅ Creates triggers for auto-agency creation and project generation

**To apply the migration:**

```bash
# Option 1: Via Supabase CLI (Recommended)
cd /path/to/your/main-app
cp /home/user/agency-box-builder/supabase/migrations/20250115100000_merge_agency_into_main_app.sql ./supabase/migrations/
supabase db push

# Option 2: Via Supabase Dashboard
# Copy the SQL from the migration file and paste into SQL Editor
```

### Step 3: Verify Migration Success

Run this verification query:

```sql
-- Check that all tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('agencies', 'clients', 'agency_members', 'agency_projects', 'websites');

-- Check websites table now has agency columns
SELECT column_name FROM information_schema.columns
WHERE table_name = 'websites'
AND column_name IN ('agency_id', 'client_id', 'context_type');

-- Verify helper functions exist
SELECT routine_name FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN ('get_agency_id', 'get_user_role', 'get_user_type');
```

**Expected result:** All queries should return the listed items.

### Step 4: Verify Existing Data is Preserved

```sql
-- Check that all existing websites still exist
SELECT COUNT(*) as total_websites,
       COUNT(CASE WHEN user_id IS NOT NULL THEN 1 END) as b2c_websites,
       COUNT(CASE WHEN agency_id IS NOT NULL THEN 1 END) as agency_websites
FROM websites;

-- All existing websites should show as B2C websites
```

---

## 🎨 Frontend Integration

### Step 1: Copy Middleware File

Copy the middleware to your Main App:

```bash
# From the agency-box-builder repo
cp /home/user/agency-box-builder/integration/middleware.ts /path/to/your/main-app/middleware.ts
```

**What this does:**
- Detects user type (B2C vs Agency) from metadata or database
- Routes B2C users to `/app/dashboard`
- Routes Agency users to `/app/agency/dashboard`
- Enforces role-based access control (admin-only routes)

### Step 2: Create Agency Dashboard Pages

Create the following directory structure in your Main App:

```
/path/to/your/main-app/
└── app/
    ├── (existing-b2c-routes)/
    │   ├── dashboard/
    │   └── ...
    └── agency/                          ← NEW
        ├── dashboard/
        │   └── page.tsx                 ← Main agency overview
        ├── clients/
        │   ├── page.tsx                 ← Client list
        │   ├── new/
        │   │   └── page.tsx            ← Add new client
        │   └── [id]/
        │       ├── page.tsx            ← Client details
        │       └── edit/
        │           └── page.tsx        ← Edit client
        ├── projects/
        │   ├── page.tsx                 ← Project list
        │   ├── new/
        │   │   └── page.tsx            ← Create project (AI generation)
        │   └── [id]/
        │       └── page.tsx            ← Project details
        ├── team/
        │   └── page.tsx                 ← Team management
        └── settings/
            └── page.tsx                 ← Agency settings
```

**Copy the example pages:**

```bash
# From agency-box-builder repo
cp -r /home/user/agency-box-builder/integration/pages/app/agency/* /path/to/your/main-app/app/agency/
```

**Example pages provided:**
- ✅ `app/agency/dashboard/page.tsx` - Main dashboard with stats
- ✅ `app/agency/clients/page.tsx` - Client management
- ✅ `app/agency/projects/new/page.tsx` - Project creation with AI generation

### Step 3: Update Navigation

Add conditional navigation based on user type:

```tsx
// components/Navigation.tsx (example)
'use client';

import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useEffect, useState } from 'react';

export function Navigation() {
  const supabase = createClientComponentClient();
  const [userType, setUserType] = useState<'user' | 'agency' | null>(null);

  useEffect(() => {
    async function getUserType() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Check metadata
        if (user.user_metadata?.type === 'agency') {
          setUserType('agency');
        } else {
          setUserType('user');
        }
      }
    }
    getUserType();
  }, []);

  if (userType === 'agency') {
    return (
      <nav>
        <a href="/app/agency/dashboard">Dashboard</a>
        <a href="/app/agency/clients">Clients</a>
        <a href="/app/agency/projects">Projects</a>
        <a href="/app/agency/team">Team</a>
      </nav>
    );
  }

  return (
    <nav>
      <a href="/app/dashboard">Dashboard</a>
      <a href="/app/websites">My Websites</a>
      <a href="/app/settings">Settings</a>
    </nav>
  );
}
```

---

## 🛣️ Middleware Setup

The middleware file (`middleware.ts`) has already been created. Here's what you need to know:

### Key Features

1. **Authentication Check**
   - Redirects unauthenticated users to `/login`

2. **User Type Detection**
   - Checks `user_metadata.type` from Supabase Auth
   - Falls back to `agency_members` table lookup

3. **Dual Routing**
   - Agency users accessing `/app/*` → Rewritten to `/app/agency/*`
   - B2C users accessing `/app/agency/*` → Redirected to `/app/dashboard`
   - `/app` root → Redirected based on user type

4. **Role-Based Access Control**
   - Admin-only routes: `/app/agency/settings`, `/app/agency/team`, `/app/agency/billing`
   - Non-admins redirected to dashboard

### Configuration

Ensure your `middleware.ts` is in the **root** of your Next.js app:

```
/path/to/your/main-app/
├── middleware.ts          ← Must be here!
├── app/
├── package.json
└── ...
```

---

## 🤖 AI Generation Update

### Step 1: Copy Unified AI Generation File

```bash
cp /home/user/agency-box-builder/integration/ai-generation-unified.ts /path/to/your/main-app/lib/ai-generation-unified.ts
```

### Step 2: Update Your Existing AI Generation

**Before (B2C only):**
```typescript
// Old code
async function generateWebsite(userId: string, prompt: string) {
  const storagePath = `users/${userId}/websites/${websiteId}`;
  // ... AI generation logic ...
  await saveToStorage(storagePath, generatedContent);
}
```

**After (Unified):**
```typescript
import { generateWebsite } from '@/lib/ai-generation-unified';

// B2C context
await generateWebsite({
  prompt: userPrompt,
  context: {
    type: 'b2c',
    userId: session.user.id,
    websiteId: websiteId,
  },
});

// Agency context
await generateWebsite({
  prompt: clientPrompt,
  context: {
    type: 'agency',
    agencyId: agencyId,
    clientId: clientId,
    projectId: projectId,
  },
});
```

### Step 3: Update Edge Function

Replace the mock `ai-website-generator` edge function:

```bash
# Replace the mock implementation
cp /home/user/agency-box-builder/supabase/functions/ai-website-generator/index.ts /path/to/your/main-app/supabase/functions/ai-website-generator/index.ts
```

**Then update the edge function to use your real AI service:**

```typescript
// supabase/functions/ai-website-generator/index.ts

import { handleEdgeFunctionRequest } from '../../lib/ai-generation-unified.ts';

serve(async (req: Request) => {
  return await handleEdgeFunctionRequest(req);
});
```

### Step 4: Connect to Your Real AI Engine

In `lib/ai-generation-unified.ts`, replace the `callAIService` function:

```typescript
// lib/ai-generation-unified.ts

async function callAIService(prompt: string, context: GenerationContext) {
  // TODO: Replace with your actual AI service

  // Example: OpenAI GPT-4
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: 'You are a website generator...' },
      { role: 'user', content: prompt },
    ],
  });

  // Example: Anthropic Claude
  const response = await anthropic.messages.create({
    model: 'claude-3-opus-20240229',
    messages: [{ role: 'user', content: prompt }],
  });

  // Example: Your custom API
  const response = await fetch('https://your-ai-api.com/generate', {
    method: 'POST',
    body: JSON.stringify({ prompt }),
  });

  return {
    html: generatedHtml,
    css: generatedCss,
    js: generatedJs,
  };
}
```

---

## 📁 File Structure

After integration, your Main App should look like this:

```
/path/to/your/main-app/
├── middleware.ts                          ← NEW (Dual-routing logic)
├── app/
│   ├── (b2c-routes)/
│   │   ├── dashboard/
│   │   │   └── page.tsx                  ← B2C user dashboard
│   │   └── ...
│   └── agency/                            ← NEW (Agency routes)
│       ├── dashboard/
│       │   └── page.tsx                  ← Agency dashboard
│       ├── clients/
│       │   ├── page.tsx
│       │   └── new/
│       │       └── page.tsx
│       ├── projects/
│       │   ├── page.tsx
│       │   └── new/
│       │       └── page.tsx              ← Connects to unified AI
│       └── team/
│           └── page.tsx
├── lib/
│   └── ai-generation-unified.ts          ← NEW (Unified AI logic)
├── supabase/
│   ├── migrations/
│   │   ├── (existing-migrations)
│   │   └── 20250115100000_merge_agency_into_main_app.sql  ← NEW
│   └── functions/
│       └── ai-website-generator/
│           └── index.ts                  ← UPDATED (Uses unified logic)
└── ...
```

---

## 🧪 Testing & Verification

### Test 1: Agency Signup Flow

1. Create a new agency user:

```bash
# Via Supabase Auth
curl -X POST 'https://your-project.supabase.co/auth/v1/signup' \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "agency@example.com",
    "password": "secure-password",
    "data": {
      "type": "agency",
      "agency_name": "Test Agency"
    }
  }'
```

2. Verify:
   - Check `agencies` table has a new row
   - Check `agency_members` table has a link with role 'admin'
   - Login and verify you're redirected to `/app/agency/dashboard`

### Test 2: B2C User Flow

1. Create a regular B2C user:

```bash
curl -X POST 'https://your-project.supabase.co/auth/v1/signup' \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "secure-password",
    "data": {
      "type": "user"
    }
  }'
```

2. Verify:
   - No agency record created
   - Login and verify you're redirected to `/app/dashboard`
   - Trying to access `/app/agency/*` redirects you back to `/app/dashboard`

### Test 3: AI Generation - Agency Context

1. As an agency user, create a client
2. Create a new project for that client
3. Verify:
   - Project status changes to 'generating'
   - Edge function is triggered
   - Files are saved to: `agencies/{agency_id}/clients/{client_id}/projects/{project_id}/`
   - Project status updates to 'live' with `generated_url`

### Test 4: AI Generation - B2C Context

1. As a B2C user, create a new website
2. Trigger generation
3. Verify:
   - Website status changes to 'generating'
   - Files are saved to: `users/{user_id}/websites/{website_id}/`
   - Website status updates to 'live' with URL

### Test 5: RLS Policies

```sql
-- As Agency User 1
SELECT * FROM clients; -- Should only see Agency 1's clients

-- As Agency User 2
SELECT * FROM clients; -- Should only see Agency 2's clients

-- As B2C User
SELECT * FROM clients; -- Should return 0 rows
SELECT * FROM websites WHERE user_id = auth.uid(); -- Should see only own websites
```

---

## 🚀 Deployment

### Step 1: Deploy Database Migration

```bash
# Production deployment
supabase db push --db-url "postgresql://postgres:[password]@[host]:5432/postgres"
```

### Step 2: Deploy Edge Functions

```bash
# Deploy the updated AI generation function
supabase functions deploy ai-website-generator --project-ref YOUR_PROJECT_REF
```

### Step 3: Deploy Frontend

```bash
# Build and deploy your Next.js app
npm run build
# Deploy to Vercel/Netlify/etc.
vercel deploy --prod
```

### Step 4: Update Environment Variables

Ensure these variables are set in production:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI Services (choose one or multiple)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Storage
NEXT_PUBLIC_STORAGE_BUCKET=websites
```

---

## 📊 Summary of Changes

### Database Changes
- ✅ 4 new tables: `agencies`, `clients`, `agency_members`, `agency_projects`
- ✅ 2 new columns on `websites`: `agency_id`, `client_id`
- ✅ 1 computed column: `context_type`
- ✅ 4 helper functions: `get_agency_id()`, `get_user_role()`, `get_user_type()`, `complete_project_generation()`
- ✅ 18 RLS policies for agency tables
- ✅ Updated RLS policies for `websites` table
- ✅ 2 triggers: auto-agency creation, project generation

### Frontend Changes
- ✅ New middleware for dual-routing
- ✅ New agency dashboard pages under `/app/agency/*`
- ✅ Updated navigation to support both user types
- ✅ Client management pages
- ✅ Project creation pages

### Backend Changes
- ✅ Unified AI generation logic (`lib/ai-generation-unified.ts`)
- ✅ Updated edge function to support both contexts
- ✅ Storage path generator (B2C vs Agency)
- ✅ Database update logic for both tables

---

## 🎯 Next Steps

1. **Customize Agency Branding**
   - Update `branding_config` JSONB field
   - Add custom domain support
   - Implement white-labeling

2. **Add Billing Integration**
   - Connect Stripe Connect for agencies
   - Implement subscription plans
   - Add usage-based billing

3. **Enhance Team Management**
   - Invite system for team members
   - Permission granularity (read-only, etc.)
   - Activity logs

4. **Improve AI Generation**
   - Add template selection
   - Support multiple AI models
   - Implement regeneration/editing

5. **Analytics & Reporting**
   - Agency-level analytics dashboard
   - Client website performance metrics
   - Usage reports

---

## 🐛 Troubleshooting

### Issue: Middleware redirect loop

**Solution:** Ensure `config.matcher` in `middleware.ts` excludes static files:

```typescript
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
```

### Issue: RLS policy blocking operations

**Solution:** Check that `get_agency_id()` is returning the correct value:

```sql
SELECT public.get_agency_id();
```

### Issue: Edge function not triggering

**Solution:** Verify the trigger is active:

```sql
SELECT * FROM pg_trigger WHERE tgname = 'on_project_created';
```

### Issue: Files not uploading to storage

**Solution:** Check storage bucket exists and has correct policies:

```sql
-- Ensure bucket exists
SELECT * FROM storage.buckets WHERE name = 'websites';

-- Check bucket policies
SELECT * FROM storage.policies WHERE bucket_id = 'websites';
```

---

## 📚 Additional Resources

- [Supabase RLS Documentation](https://supabase.com/docs/guides/auth/row-level-security)
- [Next.js Middleware Guide](https://nextjs.org/docs/app/building-your-application/routing/middleware)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)

---

## ✅ Checklist

Use this checklist to track your progress:

- [ ] Database migration applied successfully
- [ ] Verified existing data is preserved
- [ ] Middleware file copied and configured
- [ ] Agency dashboard pages created
- [ ] Unified AI generation logic integrated
- [ ] Edge function updated
- [ ] Agency signup flow tested
- [ ] B2C user flow tested
- [ ] AI generation tested for both contexts
- [ ] RLS policies verified
- [ ] Deployed to production
- [ ] Environment variables configured

---

**🎉 Congratulations!** Your B2C Website Builder and Agency Module are now unified into a single platform!
