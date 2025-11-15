# 🚀 Quick Reference: Agency Module → Main App Merge

**TL;DR** - Copy these files to your Main App and run the migration. You're done!

---

## 📦 Files to Copy

### 1. **Database Migration** (REQUIRED)
```bash
cp supabase/migrations/20250115100000_merge_agency_into_main_app.sql \
   /path/to/main-app/supabase/migrations/
```
**Then run:** `supabase db push`

### 2. **Middleware** (REQUIRED)
```bash
cp integration/middleware.ts \
   /path/to/main-app/middleware.ts
```

### 3. **Unified AI Generation** (REQUIRED)
```bash
cp integration/ai-generation-unified.ts \
   /path/to/main-app/lib/ai-generation-unified.ts
```

### 4. **Agency Dashboard Pages** (REQUIRED)
```bash
cp -r integration/pages/app/agency/* \
      /path/to/main-app/app/agency/
```

### 5. **TypeScript Types** (OPTIONAL)
```bash
cp src/types/agency.types.ts \
   /path/to/main-app/types/agency.types.ts
```

---

## 🔑 Key Concepts

### User Routing
- **B2C User** (`type: 'user'`) → `/app/dashboard`
- **Agency User** (`type: 'agency'`) → `/app/agency/dashboard`

### File Storage
- **B2C:** `/users/{user_id}/websites/{website_id}/`
- **Agency:** `/agencies/{agency_id}/clients/{client_id}/projects/{project_id}/`

### Database Tables
- **B2C:** Uses `websites` table with `user_id`
- **Agency:** Uses `agency_projects` table with `agency_id` + `client_id`
- **Unified:** `websites` table now supports BOTH via nullable foreign keys

---

## 🛠️ 3-Step Integration

### Step 1: Database
```bash
# Copy migration
cp supabase/migrations/20250115100000_merge_agency_into_main_app.sql \
   /path/to/main-app/supabase/migrations/

# Apply migration
cd /path/to/main-app
supabase db push
```

### Step 2: Frontend
```bash
# Copy files
cp integration/middleware.ts /path/to/main-app/middleware.ts
cp integration/ai-generation-unified.ts /path/to/main-app/lib/ai-generation-unified.ts
cp -r integration/pages/app/agency/* /path/to/main-app/app/agency/
```

### Step 3: Update AI Generation
Replace this code in your existing AI generation:

**Before:**
```typescript
const storagePath = `users/${userId}/websites/${websiteId}`;
```

**After:**
```typescript
import { generateWebsite } from '@/lib/ai-generation-unified';

// B2C Context
await generateWebsite({
  prompt,
  context: { type: 'b2c', userId, websiteId }
});

// Agency Context
await generateWebsite({
  prompt,
  context: { type: 'agency', agencyId, clientId, projectId }
});
```

---

## 🧪 Quick Test

### Test Agency Signup
```typescript
// Sign up as agency user
await supabase.auth.signUp({
  email: 'agency@example.com',
  password: 'password123',
  options: {
    data: {
      type: 'agency',
      agency_name: 'Test Agency'
    }
  }
});

// Login → Should redirect to /app/agency/dashboard
```

### Test B2C User
```typescript
// Sign up as B2C user
await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'password123',
  options: {
    data: {
      type: 'user'
    }
  }
});

// Login → Should redirect to /app/dashboard
```

---

## 📋 Verification Checklist

After integration, verify:

- [ ] ✅ Migration applied without errors
- [ ] ✅ Existing `websites` data still intact
- [ ] ✅ Agency signup creates `agency` and `agency_member` records
- [ ] ✅ B2C signup works as before
- [ ] ✅ Agency users see `/app/agency/*` routes
- [ ] ✅ B2C users see `/app/dashboard` routes
- [ ] ✅ Middleware prevents cross-access (B2C can't access `/app/agency/*`)
- [ ] ✅ AI generation works for both contexts
- [ ] ✅ Files save to correct storage paths

---

## 🐛 Common Issues

### Issue: "user_id violates not null constraint"
**Fix:** The migration adds nullable columns. Ensure you applied the migration correctly.

### Issue: "middleware redirect loop"
**Fix:** Check `middleware.ts` has correct `config.matcher` excluding static files.

### Issue: "agency_id is null"
**Fix:** Ensure user signed up with `{ data: { type: 'agency' } }` metadata.

---

## 📚 Full Documentation

See `INTEGRATION_GUIDE.md` for complete details.

---

## 🎯 What Gets Created

### New Database Tables
1. `agencies` - Main agency records
2. `clients` - Agency clients
3. `agency_members` - User-to-agency links with roles
4. `agency_projects` - AI website generation projects

### Modified Database Tables
1. `websites` - Added `agency_id`, `client_id`, `context_type` columns

### New Frontend Routes
1. `/app/agency/dashboard` - Agency overview
2. `/app/agency/clients` - Client management
3. `/app/agency/projects` - Project management
4. `/app/agency/team` - Team management
5. `/app/agency/settings` - Agency settings

### Updated Backend Logic
1. `middleware.ts` - Dual-routing based on user type
2. `lib/ai-generation-unified.ts` - Context-aware AI generation
3. Edge function - Updated to support both contexts

---

**🎉 You're ready to launch your Unified Platform!**
