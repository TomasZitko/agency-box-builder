# 📚 AGENCY MODULE DOCUMENTATION

**Version:** 1.0
**Last Updated:** 2025-01-15
**Module Type:** Supabase Backend (Database + Edge Functions + TypeScript Types)

---

## 🎯 OVERVIEW

This documentation suite provides everything you need to **merge the Agency Module into your Main Application**. The Agency Module is a complete multi-tenant agency management system built on Supabase, designed to operate independently and integrate seamlessly into larger applications.

**What This Module Provides:**
- ✅ Multi-tenant agency management (isolation via RLS)
- ✅ Client/customer relationship management
- ✅ AI-powered website generation projects
- ✅ Role-based access control (Admin, Member, Viewer)
- ✅ Serverless edge functions for AI processing
- ✅ Complete TypeScript type definitions
- ✅ Row-Level Security policies for data isolation

---

## 📖 DOCUMENTATION INDEX

Read these documents **in order** for the smoothest integration:

### 1. **[MERGE_STRATEGY.md](./MERGE_STRATEGY.md)** - START HERE! 🚀
**The Master Integration Plan**

This is your step-by-step guide to merging the module into your Main App.

**Read this first to understand:**
- Complete merge workflow (6 phases)
- Files that can be copied directly
- Files requiring manual merge
- Conflict resolution strategies
- Rollback procedures
- Post-merge verification checklist

**Estimated Integration Time:** 4-8 hours

---

### 2. **[DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)**
**Complete Database Documentation**

Deep dive into the data structure.

**Contains:**
- ER Diagram (Mermaid.js format)
- Complete table specifications
- All indexes and foreign keys
- Row-Level Security (RLS) policies
- Database functions and triggers
- Foreign key merge strategies
- Performance optimization tips

**Tables Documented:**
- `agencies` - Tenant/agency records
- `clients` - Customer records
- `agency_members` - Team membership with RBAC
- `agency_projects` - Website generation projects

---

### 3. **[ENV_VARIABLES.md](./ENV_VARIABLES.md)**
**Environment Configuration Guide**

Every secret and configuration variable you need.

**Includes:**
- ✅ 4 Required variables (Critical)
- ⚠️ 2 Conditional variables (Stripe)
- 💡 2 Optional variables (AI services)

**For Each Variable:**
- What it does
- Where to find it
- Example values
- Security warnings
- Validation commands

---

### 4. **[API_SURFACE.md](./API_SURFACE.md)**
**Complete API Reference**

Map of all endpoints, functions, and operations.

**Covers:**
- Supabase REST API endpoints (auto-generated CRUD)
- RPC functions (`get_agency_id()`, `get_user_role()`, etc.)
- Edge functions (`ai-website-generator`)
- Realtime subscriptions
- Authentication flows
- Error handling
- cURL examples and TypeScript usage

---

### 5. **[TYPES_SDK.md](./TYPES_SDK.md)**
**TypeScript Integration Guide**

Type-safe development with full IDE support.

**Includes:**
- All TypeScript type definitions
- Enums (`AgencyRole`, `ProjectStatus`)
- Table interfaces (`Agency`, `Client`, `AgencyProject`)
- Input/Output types for CRUD
- Supabase Database type
- Type guards for runtime validation
- Naming conflict resolution strategies

---

## 🚀 QUICK START

**Never merged a Supabase module before? Follow this:**

### Step 1: Read the Master Plan
```bash
# Open the merge strategy
cat docs/MERGE_STRATEGY.md
```

### Step 2: Backup Your Database
```bash
# Create a backup before making changes
supabase db dump --project-ref YOUR_PROJECT_REF > backup.sql
```

### Step 3: Set Up Environment Variables
```bash
# Copy .env.example to your Main App
cp .env.example {MAIN_APP}/.env.local

# Fill in your values (see ENV_VARIABLES.md)
nano {MAIN_APP}/.env.local
```

### Step 4: Create Migration
```bash
cd {MAIN_APP}

# Create new migration
supabase migration new agency_module_integration

# Copy schema from this module's migration file
# See MERGE_STRATEGY.md Phase 2 for details
```

### Step 5: Test Locally
```bash
# Reset local database and apply migrations
supabase db reset

# Verify all tables created
supabase db remote changes
```

### Step 6: Deploy Edge Functions
```bash
# Copy edge function folder
cp -r {AGENCY_MODULE}/supabase/functions/ai-website-generator ./supabase/functions/

# Deploy to production
supabase functions deploy ai-website-generator
```

### Step 7: Copy TypeScript Types
```bash
# Copy type definitions
cp {AGENCY_MODULE}/src/types/agency.types.ts ./src/types/

# Generate database types
supabase gen types typescript --project-ref YOUR_PROJECT_REF > src/types/database.types.ts
```

### Step 8: Build Frontend
```bash
# Create agency dashboard routes (Next.js example)
mkdir -p app/agency/{clients,projects,team}

# Use examples from examples/client-example.ts
```

---

## ⚠️ IMPORTANT WARNINGS

### 🔴 CRITICAL - Data Loss Risk
- Always backup your database before applying migrations
- Foreign keys use `ON DELETE CASCADE` - deleting an agency deletes all its data
- Test in staging environment first

### 🔴 CRITICAL - Security
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code
- Never commit `.env` files with real secrets
- Use different keys for development and production

### ⚠️ HIGH - Naming Conflicts
- Check if your Main App has tables named: `agencies`, `clients`, `agency_members`, `agency_projects`
- Check for function name conflicts: `get_agency_id()`, `get_user_role()`
- See DATABASE_SCHEMA.md "Foreign Key Strategy" for merge options

---

## 📊 DOCUMENTATION STATISTICS

| Document | Lines | Size | Purpose |
|----------|-------|------|---------|
| `MERGE_STRATEGY.md` | 923 | 25 KB | Master integration plan |
| `DATABASE_SCHEMA.md` | 1,176 | 33 KB | Complete data structure |
| `ENV_VARIABLES.md` | 750 | 20 KB | Environment configuration |
| `API_SURFACE.md` | 1,098 | 24 KB | API reference |
| `TYPES_SDK.md` | 1,150 | 25 KB | TypeScript integration |
| **TOTAL** | **5,097** | **127 KB** | Complete documentation |

---

## 🔄 MIGRATION WORKFLOW SUMMARY

```mermaid
graph TD
    A[Read MERGE_STRATEGY.md] --> B[Backup Database]
    B --> C[Audit Naming Conflicts]
    C --> D[Set Environment Variables]
    D --> E[Create Migration File]
    E --> F[Copy Schema to Migration]
    F --> G[Test Locally]
    G --> H{Tests Pass?}
    H -->|No| I[Fix Errors]
    I --> G
    H -->|Yes| J[Deploy to Staging]
    J --> K[Deploy Edge Functions]
    K --> L[Copy TypeScript Types]
    L --> M[Build Frontend]
    M --> N[Deploy to Production]
    N --> O[Verify & Monitor]
```

---

## 🧪 TESTING CHECKLIST

After integration, verify:

### Database
- [ ] All 4 tables exist (`agencies`, `clients`, `agency_members`, `agency_projects`)
- [ ] All indexes created
- [ ] RLS enabled on all tables
- [ ] All triggers active
- [ ] All functions deployed

### Edge Functions
- [ ] `ai-website-generator` deployed and responding
- [ ] Function has `SUPABASE_SERVICE_ROLE_KEY` secret
- [ ] Logs show no errors

### Authentication
- [ ] Agency signup creates agency + member records
- [ ] `get_agency_id()` returns correct UUID
- [ ] `get_user_role()` returns correct role

### Authorization
- [ ] Admin can manage all resources
- [ ] Member can create/update but not delete
- [ ] Viewer has read-only access
- [ ] Multi-tenancy isolation works (agencies can't see each other)

### Frontend (if applicable)
- [ ] Dashboard shows stats
- [ ] CRUD operations work for clients/projects
- [ ] Team management functional
- [ ] Project creation triggers AI generation

---

## 🆘 TROUBLESHOOTING

### Issue: "Table already exists"
**Solution:** See DATABASE_SCHEMA.md → "Foreign Key Strategy" for merge options

### Issue: "RLS blocks all queries"
**Solution:** Verify user is in `agency_members` table with correct `agency_id`

### Issue: "Edge function can't access database"
**Solution:** Set `SUPABASE_SERVICE_ROLE_KEY` secret:
```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="your-key" --project-ref PROJECT_REF
```

### Issue: "TypeScript errors after integration"
**Solution:** Regenerate database types:
```bash
supabase gen types typescript --project-ref PROJECT_REF > src/types/database.types.ts
```

---

## 📞 SUPPORT RESOURCES

- **Supabase Docs:** [https://supabase.com/docs](https://supabase.com/docs)
- **Migration Guide:** [https://supabase.com/docs/guides/cli/local-development](https://supabase.com/docs/guides/cli/local-development)
- **RLS Policies:** [https://supabase.com/docs/guides/auth/row-level-security](https://supabase.com/docs/guides/auth/row-level-security)
- **Edge Functions:** [https://supabase.com/docs/guides/functions](https://supabase.com/docs/guides/functions)

---

## 📝 VERSION HISTORY

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-01-15 | Initial documentation release |

---

## 📄 LICENSE

This documentation is part of the Agency Module codebase.

---

**Ready to begin?** → Open [MERGE_STRATEGY.md](./MERGE_STRATEGY.md) and follow the step-by-step plan!
