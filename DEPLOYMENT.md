# BeAligned Deployment Guide

Complete guide for deploying BeAligned to production using Vercel and Supabase.

## Table of Contents
- [Quick Reference](#quick-reference)
- [Environment Setup](#environment-setup)
- [Deployment Workflow](#deployment-workflow)
- [Database Migrations](#database-migrations)
- [Edge Functions](#edge-functions)
- [Troubleshooting](#troubleshooting)

---

## Quick Reference

**Production URL**: https://bealigned.app
**Staging URL**: https://staging.bealigned.app
**Platform**: Vercel (Frontend) + Supabase (Backend)
**Repository**: https://github.com/ksmotomann/bealigned_v2

### Environments

| Environment | URL | Branch | Database | Purpose |
|------------|-----|---------|----------|---------|
| **Production** | bealigned.app | `main` | Production DB | Live app for all users |
| **Staging** | staging.bealigned.app | `staging` | Staging DB | UAT testing before production |
| **Local** | localhost:8081 | any | Local Supabase | Development |

---

## Environment Setup

### Required Environment Variables

#### Production (Vercel)
Add these in **Vercel → Settings → Environment Variables** for **Production** environment:

```bash
EXPO_PUBLIC_SUPABASE_PROD_URL=https://oohrdabehxzzwdmpmcfv.supabase.co
EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY=[your_anon_key]
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=[your_stripe_key]
EXPO_PUBLIC_BASE_URL=https://bealigned.app
EXPO_PUBLIC_ADMIN_EDGE_KEY=[your_admin_key]
```

**⚠️ IMPORTANT**:
- Use the **anon/publishable key**, NOT the service role key
- Never set `EXPO_PUBLIC_ENVIRONMENT` in Vercel production environment (defaults to production)
- Secret keys (service role, API keys) go in Supabase Edge Function secrets, NOT Vercel

#### Staging (Vercel Staging Branch)
Add these in **Vercel → Settings → Environment Variables** for **Staging** branch only:

```bash
EXPO_PUBLIC_ENVIRONMENT=staging
EXPO_PUBLIC_SUPABASE_STAGING_URL=https://jajqnjjyijbmthqplosj.supabase.co
EXPO_PUBLIC_SUPABASE_STAGING_PUBLISHABLE_KEY=[staging_anon_key]
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=[test_stripe_key]
EXPO_PUBLIC_BASE_URL=https://staging.bealigned.app
EXPO_PUBLIC_ADMIN_EDGE_KEY=[staging_admin_key]
```

**⚠️ Staging Notes**:
- Staging uses a completely separate Supabase project
- Test data only - may be reset periodically
- Use test Stripe keys (not production)
- See `STAGING.md` for UAT testing guidelines

#### Local Development
See `.env.example` and copy to `.env` with your values.

---

## Deployment Workflow

### Three-Tier Workflow (Feature → Staging → Production)

```
Feature Branch → Preview Deployment (automatic)
     ↓ PR review & approve
Staging Branch → staging.bealigned.app (automatic)
     ↓ UAT testing & approval
Main Branch → bealigned.app (automatic)
```

### Deploying to Staging

```bash
# 1. Merge feature to staging branch
git checkout staging
git pull origin staging
git merge feature/your-feature-name

# 2. Push to trigger staging deployment
git push origin staging

# 3. Deploy database migrations to staging
npm run db:push:staging

# 4. Deployment happens automatically (~2-3 minutes)
# Check https://staging.bealigned.app

# 5. Notify UAT testers
# See STAGING.md for UAT process
```

### Deploying to Production

⚠️ **ONLY deploy to production after UAT approval on staging!**

```bash
# 1. Ensure staging has been tested and approved
# Check STAGING.md for UAT checklist

# 2. Merge staging to main
git checkout main
git pull origin main
git merge staging

# 3. Push to trigger production deployment
git push origin main

# 4. Deploy database migrations to production
npm run db:push:prod

# 5. Deploy edge functions (if changed)
npx supabase functions deploy [function-name]
# or
npx supabase functions deploy --all

# 6. Deployment happens automatically (~2-3 minutes)
# Check https://vercel.com for deployment status

# 7. Verify production deployment
# Test https://bealigned.app
```

**Migration Notes**:
- `npm run db:push:staging` - Push to staging database
- `npm run db:push:prod` - Push to production database
- Always test migrations on staging first

### Pre-Deployment Checklist

Before deploying to production:

- [ ] **Test locally** - Run app with `EXPO_PUBLIC_ENVIRONMENT=local`
- [ ] **Verify migrations** - Check `supabase/migrations/` for new files
- [ ] **Check environment variables** - Compare `.env` with `.env.example`
- [ ] **Review code changes** - `git diff main`
- [ ] **Run tests** (if available) - `npm test`
- [ ] **Check Vercel environment variables** - Ensure all required vars are set

### Post-Deployment Verification

After deployment completes:

- [ ] **Check deployment status** - Vercel dashboard shows "Ready"
- [ ] **Test production URL** - https://bealigned.app loads correctly
- [ ] **Verify database connection** - Check console for Supabase logs
- [ ] **Test core features**:
  - [ ] User signup with alignment code
  - [ ] Reflection creation
  - [ ] Chat functionality
  - [ ] Survey triggers (if applicable)
- [ ] **Monitor error logs** - Vercel Functions logs for any issues

---

## Database Migrations

### Creating Migrations

```bash
# Create new migration file
npx supabase migration new descriptive_name

# Edit the file: supabase/migrations/TIMESTAMP_descriptive_name.sql
# Write idempotent SQL (use IF NOT EXISTS, etc.)
```

### Migration Best Practices

✅ **DO**:
- Use `IF NOT EXISTS` for safety
- Include both schema changes AND data updates in one migration
- Test locally before deploying: `npx supabase migration up`
- Include comments explaining what the migration does
- Use `ON CONFLICT DO NOTHING` for INSERT statements

❌ **DON'T**:
- Make destructive changes without confirmation
- Skip local testing
- Include sensitive data in migrations (use Edge Function secrets)
- Create multiple migrations for one logical change

### Example Migration

```sql
-- Add FRESHSTARTS alignment code
-- Created: 2025-11-16
-- Purpose: Add new promotional code for Fresh Starts program

INSERT INTO alignment_codes (
    code,
    user_type,
    trial_days,
    conversion_price
)
VALUES (
    'FRESHSTARTS',
    'user',
    30,
    0.00
)
ON CONFLICT (code) DO NOTHING;
```

### Deploying Migrations

```bash
# Deploy all pending migrations to production
npx supabase db push

# Check migration status
npx supabase migration list

# Repair migration history if needed
npx supabase migration repair --status reverted [migration_name]
```

### Migration Troubleshooting

**"Migration already applied"**
- Normal if migration was previously run
- Check `supabase_migrations.schema_migrations` table
- Use `npx supabase migration list` to see status

**"Remote migration versions not found"**
- Local migrations don't match production
- Solution: `npx supabase migration repair` (see error message for exact command)

---

## Edge Functions

### Deploying Functions

```bash
# Deploy single function
npx supabase functions deploy chat

# Deploy all functions
npx supabase functions deploy --all

# Test function locally
npx supabase functions serve
```

### Function Secrets

Configure sensitive variables in **Supabase Dashboard → Edge Functions → Secrets**:

```bash
OPENAI_API_KEY=[your_key]
GROK_API_KEY=[your_key]
RESEND_API_KEY=[your_key]
STRIPE_SECRET_KEY=[your_key]
```

**Never** add these to Vercel - they're server-side only.

---

## Troubleshooting

### Common Issues

#### "supabaseUrl is required" Error

**Symptom**: App fails to load, console shows Supabase URL error

**Cause**: Missing environment variables in Vercel

**Fix**:
1. Go to Vercel → Settings → Environment Variables
2. Ensure `EXPO_PUBLIC_SUPABASE_PROD_URL` and `EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY` are set
3. Redeploy from Deployments tab

#### 401 Unauthorized on API Calls

**Symptom**: Database queries return 401 errors

**Cause**: Wrong Supabase key in Vercel (service role instead of anon key)

**Fix**:
1. Verify `EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY` in Vercel
2. Key should start with `eyJ...` and contain `"role":"anon"`
3. Get correct key from Supabase Dashboard → Settings → API
4. Update in Vercel and redeploy

#### Environment Variable Changes Not Applied

**Symptom**: Code changes work but environment variable changes don't

**Cause**: Vercel only picks up env vars on deployment

**Fix**:
1. Add/update environment variables in Vercel
2. Go to Deployments → Latest deployment → Redeploy
3. Wait 2-3 minutes for deployment to complete

#### Missing Reflections/Data

**Symptom**: Production shows 0 reflections

**Cause**: Database connection issue (usually env vars)

**Fix**:
1. Check browser console for connection errors
2. Verify environment variables in Vercel
3. Confirm data exists: `npx supabase db query "SELECT COUNT(*) FROM reflection_sessions"`

### Validation System

The app includes automatic environment validation (as of 2025-11-16):

**On startup**, the app checks:
- ✅ Required variables are present
- ⚠️  Optional variables (warning only)
- ❌ Throws clear error if required vars are missing

See `lib/validateEnv.ts` for implementation.

---

## Emergency Procedures

### Rollback a Bad Deployment

```bash
# In Vercel Dashboard:
# 1. Go to Deployments tab
# 2. Find last known good deployment
# 3. Click "..." → "Promote to Production"

# If database migration is the issue:
# Contact Supabase support - migrations can't be auto-rolled back
# Manual fix: Write inverse migration or restore from backup
```

### Production is Down

1. **Check Vercel status**: https://vercel.com/[your-project]/deployments
2. **Check Supabase status**: https://status.supabase.com
3. **View error logs**: Vercel → Functions → Logs
4. **Quick fixes**:
   - Redeploy last known good version
   - Check environment variables
   - Verify Supabase connection
   - Check database quotas/limits

---

## Monitoring & Maintenance

### Regular Checks

**Weekly**:
- Review Vercel function logs for errors
- Check Supabase database usage/limits
- Monitor user signup patterns
- Review survey response rates

**Monthly**:
- Rotate sensitive keys (service role, admin keys)
- Review and cleanup old test data
- Check for Supabase/Vercel billing changes
- Update dependencies: `npm outdated`

### Logs

**Vercel Logs**:
- Go to Vercel Dashboard → Functions → Logs
- Filter by error level
- Check for 500 errors or timeouts

**Supabase Logs**:
- Go to Supabase Dashboard → Logs
- API logs show database queries
- Edge Function logs show backend execution

**Browser Console**:
- Check for client-side errors
- Look for connection issues
- Monitor API response times

---

## Contact & Support

**Vercel Support**: https://vercel.com/support
**Supabase Support**: https://supabase.com/support
**Project Documentation**: See `CLAUDE.md` for project-specific notes

---

## Changelog

**2025-12-15**: Added staging environment support
- Added three-tier deployment workflow (Feature → Staging → Production)
- Added separate staging Supabase database
- Added staging environment variables configuration
- Added staging deployment workflow
- Added npm scripts for staging database operations
- Created STAGING.md for UAT testing guidelines

**2025-11-16**: Complete rewrite for BeAligned v2 architecture
- Added migration workflow
- Added environment validation system
- Added comprehensive troubleshooting
- Removed outdated GitHub webhook content
