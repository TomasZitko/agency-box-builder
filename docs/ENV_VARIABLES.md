# 🔐 ENVIRONMENT VARIABLES DOCUMENTATION

**Document Version:** 1.0
**Last Updated:** 2025-01-15
**Reference File:** `/.env.example`

---

## 📋 EXECUTIVE SUMMARY

This document provides a comprehensive checklist of all environment variables required to run the Agency Module in your Main App.

**Variable Categories:**
- ✅ **Required (Critical):** Must be set or the app will not function
- ⚠️ **Required (Conditional):** Needed if you use specific features
- 💡 **Optional:** Enhances functionality but not required

**Total Variables:** 8
- Required: 4
- Conditional: 2
- Optional: 2

---

## 🔑 REQUIRED ENVIRONMENT VARIABLES (CRITICAL)

### 1. `NEXT_PUBLIC_SUPABASE_URL`

**Type:** Public (Client-Side Safe)
**Format:** `https://{project-ref}.supabase.co`
**Example:** `https://abcdefghijklmnop.supabase.co`

**Purpose:**
The base URL for your Supabase project. Used by the Supabase JavaScript client to connect to your database, authentication, and edge functions.

**Where to Find:**
1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to **Project Settings** → **API**
4. Copy **Project URL**

**Used In:**
- Supabase client initialization (`lib/supabase.ts`)
- All database queries
- Authentication flows
- Edge function calls

**Example Usage:**
```typescript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,  // ← This variable
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
```

**Validation:**
```bash
# Should return 200 OK
curl $NEXT_PUBLIC_SUPABASE_URL/rest/v1/
```

> ⚠️ **CRITICAL:** This variable MUST start with `NEXT_PUBLIC_` to be accessible in browser/client-side code (Next.js convention).

---

### 2. `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**Type:** Public (Client-Side Safe)
**Format:** `eyJ...` (JWT token, ~300 characters)
**Example:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTY3MDAwMDAwMCwiZXhwIjoxOTg1NTc2MDAwfQ...`

**Purpose:**
Anonymous key for client-side Supabase operations. This key is safe to expose publicly because:
- It only grants access allowed by Row-Level Security (RLS) policies
- All sensitive operations require authentication
- RLS policies enforce tenant isolation

**Where to Find:**
1. Supabase Dashboard → **Project Settings** → **API**
2. Copy **Project API keys** → **anon public**

**Used In:**
- Supabase client initialization
- All client-side database queries
- Authentication (signup, signin)
- Public API access

**Example Usage:**
```typescript
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!  // ← This variable
)
```

**Security Notes:**
- ✅ Safe to commit to client-side bundles
- ✅ Protected by RLS policies
- ❌ Cannot bypass RLS or access restricted data
- ❌ Cannot perform admin operations

> 💡 **INFO:** This key is called "anon" because it represents anonymous/unauthenticated users. Once a user logs in, their JWT token grants additional permissions based on their role.

---

### 3. `SUPABASE_SERVICE_ROLE_KEY`

**Type:** Secret (Server-Side Only)
**Format:** `eyJ...` (JWT token, ~300 characters)
**Example:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoic2VydmljZV9yb2xlIiwiaWF0IjoxNjcwMDAwMDAwLCJleHAiOjE5ODU1NzYwMDB9...`

**Purpose:**
Service role key for **server-side operations** that need to bypass Row-Level Security (RLS). This is used by:
- Edge functions that need unrestricted database access
- Background jobs
- Admin operations
- System triggers

**Where to Find:**
1. Supabase Dashboard → **Project Settings** → **API**
2. Copy **Project API keys** → **service_role secret**
3. Click "Reveal" to show the secret

**Used In:**
- Edge functions (`supabase/functions/ai-website-generator/index.ts`)
- Server-side API routes (if you create any)
- Database functions marked `SECURITY DEFINER`

**Example Usage (Edge Function):**
```typescript
// supabase/functions/ai-website-generator/index.ts
import { createClient } from 'supabase'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!  // ← This variable (server-side)
)

// Can bypass RLS and access all data
const { data } = await supabase.from('agency_projects').select('*')
```

> ⚠️ **CRITICAL SECURITY WARNING:**
> - ❌ **NEVER** expose this key in client-side code
> - ❌ **NEVER** commit to version control
> - ❌ **NEVER** include in browser bundles
> - ✅ **ONLY** use in server-side code (Edge Functions, API Routes, servers)
> - ✅ **ALWAYS** store in secure environment variables

**How to Set in Edge Functions:**
```bash
# Set secret for edge function
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" --project-ref {PROJECT_REF}

# Verify secret is set
supabase secrets list --project-ref {PROJECT_REF}
```

**Validation:**
```bash
# Test service role key (should bypass RLS)
curl "$SUPABASE_URL/rest/v1/agencies" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
# Should return all agencies (no RLS filtering)
```

---

### 4. `DATABASE_URL`

**Type:** Secret (Server-Side Only)
**Format:** `postgresql://postgres:{password}@{host}:{port}/{database}?sslmode=require`
**Example:** `postgresql://postgres:your-db-password@db.abcdefghijklmnop.supabase.co:5432/postgres`

**Purpose:**
Direct PostgreSQL connection string for:
- Database migrations (`supabase db push`)
- Server-side database operations
- Data exports/backups
- Schema introspection

**Where to Find:**

**For Supabase Cloud:**
1. Supabase Dashboard → **Project Settings** → **Database**
2. Copy **Connection string** → **URI** (Connection pooling or Direct connection)
3. Replace `[YOUR-PASSWORD]` with your database password

**For Local Development:**
```bash
# Auto-generated by Supabase CLI
supabase start
# Look for "DB URL: postgresql://postgres:postgres@localhost:54322/postgres"
```

**Used In:**
- Migration scripts
- Prisma/TypeORM configuration (if used)
- Database introspection tools
- Backup scripts

**Example Usage:**
```typescript
// In a server-side script
import { Client } from 'pg'

const client = new Client({
  connectionString: process.env.DATABASE_URL
})

await client.connect()
const result = await client.query('SELECT * FROM agencies')
await client.end()
```

> ⚠️ **SECURITY WARNING:** This contains your database password. Never expose publicly!

**Validation:**
```bash
# Test connection (requires psql installed)
psql $DATABASE_URL -c "SELECT COUNT(*) FROM agencies;"
```

---

## ⚠️ CONDITIONAL ENVIRONMENT VARIABLES

These are required **only if** you use specific features.

### 5. `STRIPE_SECRET_KEY`

**Type:** Secret (Server-Side Only)
**Format:** `sk_test_...` (test) or `sk_live_...` (production)
**Example:** `sk_test_51Ab2Cd3Ef4Gh5Ij6Kl7Mn8Op9Qr0St1Uv2Wx3Yz4...`

**Purpose:**
Stripe API secret key for payment processing. Required if you implement:
- Stripe Connect for agency payouts
- Subscription billing for agencies
- Payment processing for clients

**When Required:**
- ✅ If you're using `stripe_connect_id` field in `agencies` table
- ✅ If you're building payment features
- ❌ Not required if you're not handling payments

**Where to Find:**
1. Go to [Stripe Dashboard](https://dashboard.stripe.com)
2. Go to **Developers** → **API Keys**
3. Copy **Secret key** (starts with `sk_`)

**Used In:**
- Stripe Connect onboarding flows
- Payment processing API routes
- Webhook handlers

**Example Usage:**
```typescript
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16'
})

// Create a Connected Account for an agency
const account = await stripe.accounts.create({
  type: 'express',
  email: agency.owner_email,
  capabilities: {
    card_payments: { requested: true },
    transfers: { requested: true }
  }
})

// Save account ID to agencies table
await supabase
  .from('agencies')
  .update({ stripe_connect_id: account.id })
  .eq('id', agencyId)
```

> ⚠️ **CRITICAL:** Use `sk_test_` keys for development and `sk_live_` for production. Never mix them!

---

### 6. `STRIPE_WEBHOOK_SECRET`

**Type:** Secret (Server-Side Only)
**Format:** `whsec_...`
**Example:** `whsec_1234567890abcdefghijklmnopqrstuvwxyzABCD`

**Purpose:**
Secret for verifying Stripe webhook signatures. Required if you:
- Listen to Stripe events (payment success, subscription canceled, etc.)
- Implement real-time payment notifications

**When Required:**
- ✅ If you create Stripe webhook endpoints
- ❌ Not needed if you only make API calls to Stripe (no webhooks)

**Where to Find:**
1. Stripe Dashboard → **Developers** → **Webhooks**
2. Click **Add endpoint**
3. Enter your endpoint URL (e.g., `https://yourapp.com/api/stripe-webhook`)
4. Select events to listen to
5. Copy **Signing secret** after creation

**Used In:**
- Webhook endpoint handlers (`/api/stripe-webhook`)

**Example Usage:**
```typescript
// /api/stripe-webhook/route.ts
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function POST(req: Request) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event

  try {
    // Verify webhook signature
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!  // ← This variable
    )
  } catch (err) {
    return new Response('Webhook signature verification failed', { status: 400 })
  }

  // Handle event
  switch (event.type) {
    case 'account.updated':
      // Update agency with new Stripe Connect status
      break
    case 'payment_intent.succeeded':
      // Mark project as paid
      break
  }

  return new Response('Webhook received', { status: 200 })
}
```

---

## 💡 OPTIONAL ENVIRONMENT VARIABLES

These enhance functionality but aren't required for basic operation.

### 7. `OPENAI_API_KEY`

**Type:** Secret (Server-Side Only)
**Format:** `sk-...`
**Example:** `sk-proj-abc123...`

**Purpose:**
OpenAI API key for AI-powered features. Currently **not used** in the module, but you can add it for:
- Enhanced website generation using GPT-4
- Content generation
- AI-assisted design suggestions

**Where to Find:**
1. Go to [OpenAI Platform](https://platform.openai.com)
2. Go to **API Keys**
3. Create new secret key

**Potential Usage:**
```typescript
// In edge function
import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: Deno.env.get('OPENAI_API_KEY')
})

const response = await openai.chat.completions.create({
  model: 'gpt-4',
  messages: [{
    role: 'user',
    content: `Generate HTML for: ${aiPrompt}`
  }]
})
```

---

### 8. `ANTHROPIC_API_KEY`

**Type:** Secret (Server-Side Only)
**Format:** `sk-ant-...`
**Example:** `sk-ant-api03-abc123...`

**Purpose:**
Anthropic API key for Claude AI integration. Currently **not used**, but can be added for:
- Website generation using Claude 3 Sonnet
- Advanced AI features
- Content generation

**Where to Find:**
1. Go to [Anthropic Console](https://console.anthropic.com)
2. Go to **API Keys**
3. Create new key

**Potential Usage:**
```typescript
// In edge function
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: Deno.env.get('ANTHROPIC_API_KEY')
})

const message = await anthropic.messages.create({
  model: 'claude-3-sonnet-20240229',
  max_tokens: 4096,
  messages: [{
    role: 'user',
    content: `Generate a modern website for: ${aiPrompt}`
  }]
})
```

---

## 📦 LOCAL DEVELOPMENT VARIABLES

When running Supabase locally with `supabase start`, these are auto-set:

```bash
# Auto-generated by Supabase CLI
SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU
DATABASE_URL=postgresql://postgres:postgres@localhost:54322/postgres
```

> 💡 **NOTE:** These are safe default values for local development only. **Never use in production!**

---

## 🔄 ENVIRONMENT VARIABLE SETUP GUIDE

### Step 1: Create `.env.local` in Main App

```bash
cd {MAIN_APP}
touch .env.local
```

### Step 2: Copy Template

```bash
# Copy from Agency Module's .env.example
cp {AGENCY_MODULE}/.env.example {MAIN_APP}/.env.local
```

### Step 3: Fill in Values

Edit `.env.local` with your actual values:

```bash
# Required (Critical)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres

# Conditional (if using Stripe)
STRIPE_SECRET_KEY=sk_test_YOUR_KEY
STRIPE_WEBHOOK_SECRET=whsec_YOUR_SECRET

# Optional (if using AI services)
OPENAI_API_KEY=sk-YOUR_KEY
ANTHROPIC_API_KEY=sk-ant-YOUR_KEY
```

### Step 4: Verify Variables

```bash
# Check all required variables are set
node -e "
const required = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'DATABASE_URL'
]

required.forEach(key => {
  if (!process.env[key]) {
    console.error(\`❌ Missing: \${key}\`)
  } else {
    console.log(\`✅ Set: \${key}\`)
  }
})
"
```

### Step 5: Add to `.gitignore`

```bash
# Ensure .env.local is gitignored
echo ".env.local" >> .gitignore
echo ".env" >> .gitignore
```

> ⚠️ **CRITICAL:** Never commit `.env.local` or `.env` files with real secrets!

---

## 🚀 PRODUCTION DEPLOYMENT

### Vercel

1. Go to **Project Settings** → **Environment Variables**
2. Add each variable:
   - Variable name: `NEXT_PUBLIC_SUPABASE_URL`
   - Value: `https://your-project.supabase.co`
   - Environments: Production, Preview, Development
3. Repeat for all variables

### Netlify

1. Go to **Site Settings** → **Environment variables**
2. Click **Add a variable**
3. Add each key-value pair

### Docker

```dockerfile
# In your Dockerfile or docker-compose.yml
ENV NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
# etc.
```

Or use `.env` file with Docker Compose:
```yaml
# docker-compose.yml
services:
  app:
    env_file:
      - .env.production
```

### Edge Functions (Supabase)

Edge functions need their own environment variables:

```bash
# Set secrets for edge functions
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" --project-ref {PROJECT_REF}
supabase secrets set OPENAI_API_KEY="your-openai-key" --project-ref {PROJECT_REF}

# List all secrets
supabase secrets list --project-ref {PROJECT_REF}

# Delete a secret (if needed)
supabase secrets unset OPENAI_API_KEY --project-ref {PROJECT_REF}
```

---

## ✅ VERIFICATION CHECKLIST

Before deploying, verify all environment variables:

### Database Connectivity
```bash
# Test Supabase connection
curl "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY"
# Should return: {"message": "..."}

# Test database connection
psql $DATABASE_URL -c "SELECT 1;"
# Should return: 1 row
```

### Authentication
```typescript
// Test auth
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const { data, error } = await supabase.auth.getSession()
console.log(data, error)
// Should not error (may be null session if not logged in)
```

### Service Role Access
```bash
# Test service role key
curl "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/agencies" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
# Should return agencies (bypassing RLS)
```

### Edge Functions
```bash
# Test edge function
curl -X POST "$NEXT_PUBLIC_SUPABASE_URL/functions/v1/ai-website-generator" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  -d '{"project_id": "test"}'
# Should return error about project not found (expected)
```

---

## 🔐 SECURITY BEST PRACTICES

### ✅ DO

- ✅ Use different keys for development and production
- ✅ Rotate service role keys periodically (every 90 days)
- ✅ Store secrets in secure vault (1Password, AWS Secrets Manager, etc.)
- ✅ Use environment-specific variables (`.env.local`, `.env.production`)
- ✅ Limit service role key usage to trusted server-side code only
- ✅ Enable Supabase's "Restrict to IP addresses" for service role (if possible)

### ❌ DON'T

- ❌ Commit `.env` files to Git
- ❌ Share service role keys in Slack/email
- ❌ Use production keys in development
- ❌ Expose service role keys in client-side code
- ❌ Use the same database password across environments
- ❌ Log environment variables in production

---

## 🆘 TROUBLESHOOTING

### Issue: "Invalid API key"

**Symptoms:**
```
Error: Invalid API key provided
```

**Solutions:**
1. Verify key is correct (no extra spaces/newlines)
2. Check if using correct key type (anon vs. service role)
3. Regenerate key in Supabase Dashboard if corrupted

---

### Issue: "Database connection refused"

**Symptoms:**
```
Error: connect ECONNREFUSED
```

**Solutions:**
1. Check `DATABASE_URL` format is correct
2. Verify database password is correct
3. Check if database is running (`supabase status`)
4. Verify port 5432 is not blocked by firewall

---

### Issue: "RLS policies blocking queries"

**Symptoms:**
```
Error: new row violates row-level security policy
```

**Solutions:**
1. Verify user is authenticated (`auth.uid()` returns value)
2. Check user is member of agency (`agency_members` table)
3. Verify RLS policies are correct
4. Use service role key for admin operations (server-side only)

---

### Issue: "Edge function can't access database"

**Symptoms:**
```
Error: Invalid API key in edge function
```

**Solutions:**
1. Set `SUPABASE_SERVICE_ROLE_KEY` secret:
   ```bash
   supabase secrets set SUPABASE_SERVICE_ROLE_KEY="your-key" --project-ref {PROJECT_REF}
   ```
2. Verify secret is set:
   ```bash
   supabase secrets list --project-ref {PROJECT_REF}
   ```
3. Redeploy function:
   ```bash
   supabase functions deploy ai-website-generator --project-ref {PROJECT_REF}
   ```

---

## 📚 RELATED DOCUMENTATION

- **`MERGE_STRATEGY.md`** - Integration plan
- **`DATABASE_SCHEMA.md`** - Database structure
- **`API_SURFACE.md`** - API endpoints
- **`TYPES_SDK.md`** - TypeScript integration

---

## 📞 SUPPORT RESOURCES

- [Supabase Environment Variables Guide](https://supabase.com/docs/guides/cli/config)
- [Next.js Environment Variables](https://nextjs.org/docs/basic-features/environment-variables)
- [Stripe API Keys](https://stripe.com/docs/keys)
- [OpenAI API Keys](https://platform.openai.com/docs/api-reference/authentication)

---

**Reference File:** `/.env.example`

**Complete Example `.env.local`:**
```bash
# Required
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
DATABASE_URL=postgresql://postgres:your-password@db.abcdefghijklmnop.supabase.co:5432/postgres

# Conditional (Stripe)
STRIPE_SECRET_KEY=sk_test_51...
STRIPE_WEBHOOK_SECRET=whsec_...

# Optional (AI)
OPENAI_API_KEY=sk-proj-...
ANTHROPIC_API_KEY=sk-ant-...
```
