# Supabase Local Development Guide

This guide walks you through developing and testing Supabase edge functions and database migrations locally using Docker before deploying to production.

## Table of Contents
- [Quick Start](#quick-start)
- [Initial Setup](#initial-setup)
- [Daily Workflow](#daily-workflow)
- [Testing Edge Functions](#testing-edge-functions)
- [Database Migrations](#database-migrations)
- [Complete Push Workflow](#complete-push-workflow)
- [Deployment to Production](#deployment-to-production)
- [Troubleshooting](#troubleshooting)

---

## Quick Start

```bash
# 1. Start local Supabase (all services via Docker)
npm run supabase:start

# 2. Test chat-v7 function locally with hot reload
npm run functions:serve:chat-v7

# 3. Make changes → Save → Test instantly

# 4. When satisfied, deploy to production
npm run functions:deploy:chat-v7
```

---

## Initial Setup

### Prerequisites

✅ **Already Installed:**
- Node.js and npm
- Docker (version 28.5.1)
- Supabase CLI (via npx)
- Project already initialized and linked

### One-Time Configuration

The project is already configured! You just need to verify the environment file exists:

**Check `supabase/functions/.env` exists** with these values:
```bash
OPENAI_API_KEY=<your_key>
GROK_API_KEY=<your_key>
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=<from_supabase_start_output>
```

If the `.env` file doesn't exist, copy from `.env.example` and fill in the values.

---

## Daily Workflow

### Starting Local Development

```bash
# Terminal 1: Start all Supabase services
npm run supabase:start
```

**First run takes longer** (downloads Docker images). Subsequent runs are fast.

**Output will show:**
```
API URL: http://127.0.0.1:54321
GraphQL URL: http://127.0.0.1:54321/graphql/v1
DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Studio URL: http://127.0.0.1:54323
Inbucket URL: http://127.0.0.1:54324
JWT secret: super-secret-jwt-token-with-at-least-32-characters-long
anon key: eyJh...
service_role key: eyJh...
```

Copy the `service_role key` and update `supabase/functions/.env` if needed.

### Opening Supabase Studio

```bash
# Open local Supabase Dashboard
npm run supabase:studio
```

Or visit: http://localhost:54323

This gives you full UI access to:
- Database tables and data
- SQL Editor
- Authentication users
- Storage buckets
- API logs

### Checking Service Status

```bash
npm run supabase:status
```

Shows running services and their health.

### Stopping Services

```bash
npm run supabase:stop
```

Stops all Docker containers (data persists).

---

## Testing Edge Functions

### Hot Reload Development

```bash
# Terminal 1: Keep Supabase running
npm run supabase:start

# Terminal 2: Serve chat-v7 with hot reload
npm run functions:serve:chat-v7
```

**Output:**
```
Serving functions on http://localhost:54321/functions/v1/
```

### Making Changes

1. Edit `supabase/functions/chat-v7/index.ts`
2. Save the file
3. Changes appear **instantly** (hot reload)
4. Test immediately

### Testing with curl

```bash
curl -X POST http://localhost:54321/functions/v1/chat-v7 \
  -H "Content-Type: application/json" \
  -H "apikey: <anon_key_from_supabase_start>" \
  -d '{
    "sessionId": "test-session-123",
    "userInput": "My ex and I are fighting about custody",
    "currentPhase": "LET'\''S NAME IT"
  }'
```

### Testing with Your Frontend

Update your frontend to point to local Supabase:

```bash
# In your React Native app .env.local
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
```

Then run your app as normal - it will call local edge functions.

### Viewing Function Logs

Logs appear in Terminal 2 (where `functions:serve` is running).

You'll see:
- `console.log()` output
- Error messages
- Request/response data

### Serve All Functions

```bash
npm run functions:serve
```

Makes all 48 edge functions available locally.

---

## Database Migrations

### Understanding Migrations

Your project has **93 migrations** in `supabase/migrations/`.

When you run `supabase:start`, these are **automatically applied** to your local database.

### Creating New Migrations

**Option 1: SQL-First (Write SQL directly)**

```bash
# Create new migration file
npm run migration:new add_user_preferences

# Edit the file: supabase/migrations/[timestamp]_add_user_preferences.sql
# Add your SQL:
ALTER TABLE profiles ADD COLUMN preferences JSONB;

# Test locally
npm run supabase:reset
```

**Option 2: Dashboard-First (Use UI, generate SQL)**

```bash
# 1. Make changes in local Studio
npm run supabase:studio

# 2. Use the UI to create tables, columns, etc.

# 3. Generate migration from changes
npm run db:diff -f add_user_preferences

# 4. Test locally
npm run supabase:reset
```

### Resetting Local Database

```bash
npm run supabase:reset
```

This:
1. Destroys local database
2. Recreates from scratch
3. Applies all migrations in order
4. Runs seed file (if exists)

**Safe to run repeatedly** - only affects local Docker container.

### Viewing Migration Status

```bash
npx supabase migration list
```

Shows which migrations have been applied.

### Checking Schema Differences

```bash
npm run db:diff
```

Shows differences between local and production schemas.

---

## Complete Push Workflow

This section explains the complete workflow for making changes and pushing them to both GitHub and Supabase production.

### The Three-Step Process

```
1. TEST LOCALLY  →  2. COMMIT TO GITHUB  →  3. DEPLOY TO PRODUCTION
```

### Understanding Different Types of Updates

| Change Type | GitHub | Supabase Deploy | Example |
|-------------|--------|-----------------|---------|
| **Frontend only** | ✅ Yes | ❌ No | React component, styling, UI logic |
| **Edge function** | ✅ Yes | ✅ `functions:deploy` | chat-v7, any function in `supabase/functions/` |
| **Database schema** | ✅ Yes | ✅ `db:push` | Migrations in `supabase/migrations/` |
| **Full-stack feature** | ✅ Yes | ✅ Both | New feature with DB + functions + frontend |

---

### Example 1: Updating chat-v7 Edge Function

**Scenario:** You fixed the phase tracker bug in chat-v7

```bash
# ============================================
# STEP 1: TEST LOCALLY
# ============================================

# Terminal 1: Start local Supabase
npm run supabase:start

# Terminal 2: Serve chat-v7 with hot reload
npm run functions:serve:chat-v7

# Terminal 3: Test with curl or your app
curl -X POST http://localhost:54321/functions/v1/chat-v7 \
  -H "Content-Type: application/json" \
  -d '{"sessionId": "test", "userInput": "Hello", "currentPhase": "LET'\''S NAME IT"}'

# Verify the fix works ✅

# ============================================
# STEP 2: COMMIT TO GITHUB
# ============================================

# Check what changed
git status

# Add the changed file
git add supabase/functions/chat-v7/index.ts

# Commit with descriptive message
git commit -m "Fix phase tracker bug - Phase 7 now correctly tracked

Previously getPhaseNumber() failed to map CHOOSE + COMMUNICATE to 7.
Added direct phase mapping and validation logging.

🤖 Generated with Claude Code
Co-Authored-By: Claude <noreply@anthropic.com>"

# Push to your branch (e.g., v7)
git push v2 v7

# ============================================
# STEP 3: DEPLOY TO PRODUCTION
# ============================================

# Deploy the function to Supabase production
npm run functions:deploy:chat-v7

# Output: "Deployed Functions on project oohrdabehxzzwdmpmcfv: chat-v7"

# Verify deployment
npx supabase functions list
```

**Result:**
- ✅ Code saved in GitHub (for version control and team collaboration)
- ✅ Function running in production (live for users)

---

### Example 2: Adding a Database Column

**Scenario:** You want to add a `preferences` column to the `profiles` table

```bash
# ============================================
# STEP 1: TEST LOCALLY
# ============================================

# Start local Supabase
npm run supabase:start

# Create migration file
npm run migration:new add_user_preferences

# Edit the file: supabase/migrations/[timestamp]_add_user_preferences.sql
# Add SQL:
# ALTER TABLE profiles ADD COLUMN preferences JSONB DEFAULT '{}';

# Apply migration locally
npm run supabase:reset

# Open Studio to verify
npm run supabase:studio
# Check that 'preferences' column exists in profiles table ✅

# ============================================
# STEP 2: COMMIT TO GITHUB
# ============================================

git status
git add supabase/migrations/[timestamp]_add_user_preferences.sql
git commit -m "Add preferences column to profiles table

Allows users to store custom preferences as JSONB.
Defaults to empty object for existing users.

🤖 Generated with Claude Code
Co-Authored-By: Claude <noreply@anthropic.com>"

git push v2 v7

# ============================================
# STEP 3: DEPLOY TO PRODUCTION
# ============================================

# Push migration to production database
npm run db:push

# Output: "Applying migration [timestamp]_add_user_preferences.sql..."

# Verify in production Studio
open https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv
# Check profiles table ✅
```

**Result:**
- ✅ Migration saved in GitHub
- ✅ Database updated in production

---

### Example 3: Full-Stack Feature (DB + Function + Frontend)

**Scenario:** Adding a new "favorites" feature with database, edge function, and UI

```bash
# ============================================
# STEP 1: TEST LOCALLY
# ============================================

# Start local Supabase
npm run supabase:start

# 1. Create database migration
npm run migration:new add_favorites_table

# Edit: supabase/migrations/[timestamp]_add_favorites_table.sql
# CREATE TABLE favorites (...)

# Apply locally
npm run supabase:reset

# 2. Create edge function
mkdir -p supabase/functions/get-favorites
# Create index.ts for the function

# Serve function locally
npm run functions:serve:get-favorites

# 3. Update frontend
# Edit: app/(tabs)/favorites.tsx
# Add UI to call the function

# Test the complete flow:
# - Database has favorites table ✅
# - Function retrieves favorites ✅
# - UI displays favorites ✅

# ============================================
# STEP 2: COMMIT TO GITHUB
# ============================================

git status
git add supabase/migrations/[timestamp]_add_favorites_table.sql
git add supabase/functions/get-favorites/
git add "app/(tabs)/favorites.tsx"

git commit -m "Add favorites feature

- Database: favorites table with user_id and item_id
- Edge function: get-favorites endpoint
- Frontend: Favorites tab with list UI

🤖 Generated with Claude Code
Co-Authored-By: Claude <noreply@anthropic.com>"

git push v2 v7

# ============================================
# STEP 3: DEPLOY TO PRODUCTION
# ============================================

# Deploy database migration
npm run db:push

# Deploy edge function
npm run functions:deploy

# Frontend deploys automatically (Expo/Vercel/etc.)
# Or run your build/deploy process
```

**Result:**
- ✅ All code in GitHub
- ✅ Database schema updated
- ✅ Edge function live
- ✅ Frontend updated

---

### Branch Strategy

**Current Setup:**
- **`main` branch** - Production-ready code
- **`v7` branch** - Active development for v7 features
- **Feature branches** - For larger features (optional)

**Workflow:**
```bash
# Working on v7 branch
git checkout v7

# Make changes, test locally
# ...

# Commit and push to v7
git add .
git commit -m "Your changes"
git push v2 v7

# When ready for production, create PR:
# v7 → main
```

---

### Quick Reference Commands

**Local Testing:**
```bash
npm run supabase:start          # Start all services
npm run functions:serve:chat-v7 # Test specific function
npm run supabase:reset          # Apply migrations
npm run supabase:studio         # View database
```

**Git Workflow:**
```bash
git status                      # Check changes
git add <files>                 # Stage changes
git commit -m "message"         # Commit
git push v2 v7                  # Push to v7 branch
```

**Production Deploy:**
```bash
npm run functions:deploy:chat-v7  # Deploy function
npm run db:push                   # Deploy migrations
npx supabase functions list       # Verify functions
```

---

### Common Workflows

**Just changed frontend code?**
```bash
git add app/
git commit -m "Update UI"
git push v2 v7
# Done! No Supabase deploy needed
```

**Just changed an edge function?**
```bash
# Test locally first
npm run functions:serve:chat-v7
# Then deploy
git add supabase/functions/chat-v7/
git commit -m "Fix chat-v7"
git push v2 v7
npm run functions:deploy:chat-v7
```

**Just changed database?**
```bash
# Test locally first
npm run supabase:reset
# Then deploy
git add supabase/migrations/
git commit -m "Add new table"
git push v2 v7
npm run db:push
```

---

### Rollback Procedures

**If edge function deploy causes issues:**
```bash
# Option 1: Deploy previous version
git checkout <previous-commit> supabase/functions/chat-v7/
npm run functions:deploy:chat-v7

# Option 2: Revert commit
git revert <commit-hash>
git push v2 v7
npm run functions:deploy:chat-v7
```

**If database migration causes issues:**
```bash
# Migrations can't be easily rolled back
# Create a new migration that reverses changes

npm run migration:new revert_problematic_change
# Edit to undo the change
# ALTER TABLE profiles DROP COLUMN preferences;

npm run supabase:reset  # Test locally
npm run db:push         # Deploy fix
```

**Prevention is key:** Always test locally first!

---

## Deployment to Production

### Pre-Deployment Checklist

**Before deploying edge functions:**
- [ ] Function tested locally with realistic data
- [ ] Error handling implemented
- [ ] Environment variables set in production
- [ ] No hardcoded values
- [ ] Console.logs reviewed (remove or keep)

**Before deploying migrations:**
- [ ] Migration tested with `supabase:reset` locally
- [ ] Changes verified in local Studio
- [ ] No breaking changes for existing data
- [ ] Backup plan if migration fails
- [ ] Team notified of schema changes

### Deploy Edge Functions

```bash
# Deploy specific function
npm run functions:deploy:chat-v7

# Or deploy all functions
npm run functions:deploy
```

### Deploy Database Migrations

```bash
# Push migrations to production
npm run db:push
```

**Warning:** This runs migrations on production database. Be certain they've been tested locally first.

### Set Production Secrets

If your function needs new environment variables:

```bash
npx supabase secrets set OPENAI_API_KEY=sk-...
npx supabase secrets set NEW_API_KEY=value
```

### Verify Deployment

**Functions:**
```bash
npx supabase functions list
```

**Database:**
Visit production Studio:
https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv

---

## Troubleshooting

### Docker Not Running

**Error:** `Cannot connect to Docker daemon`

**Fix:**
```bash
# Start Docker Desktop
open -a Docker

# Wait for Docker to start, then retry
npm run supabase:start
```

### Port Already in Use

**Error:** `Port 54321 is already allocated`

**Fix:**
```bash
# Stop Supabase
npm run supabase:stop

# Restart
npm run supabase:start
```

### Function Not Updating

**Problem:** Changes not appearing despite hot reload

**Fix:**
```bash
# Restart function server
# Ctrl+C in Terminal 2
npm run functions:serve:chat-v7
```

### Database Reset Fails

**Error:** `Migration failed`

**Fix:**
```bash
# Stop services
npm run supabase:stop

# Remove volumes (fresh start)
docker volume prune

# Restart
npm run supabase:start
```

### JWT Verification Errors

**Error:** `JWT verification failed`

**Fix:** Use `--no-verify-jwt` flag (already in npm scripts):
```bash
npm run functions:serve:chat-v7
# Uses: --no-verify-jwt flag for local testing
```

### Can't Connect to Local DB

**Problem:** Frontend can't reach local Supabase

**Check:**
1. Is Supabase running? `npm run supabase:status`
2. Is URL correct? `http://127.0.0.1:54321` (not localhost)
3. Is anon key set? Check `supabase start` output

---

## Available NPM Scripts

### Supabase Services
- `npm run supabase:start` - Start all services
- `npm run supabase:stop` - Stop all services
- `npm run supabase:reset` - Reset database (apply migrations)
- `npm run supabase:status` - Show service status
- `npm run supabase:studio` - Open Studio dashboard

### Edge Functions
- `npm run functions:serve` - Serve all functions
- `npm run functions:serve:chat-v7` - Serve chat-v7 only
- `npm run functions:deploy` - Deploy all functions
- `npm run functions:deploy:chat-v7` - Deploy chat-v7 only

### Database
- `npm run db:push` - Push migrations to production
- `npm run db:diff` - Show schema differences
- `npm run migration:new <name>` - Create new migration

---

## Local Services Overview

When running `supabase:start`, these services are available:

| Service | Port | URL | Purpose |
|---------|------|-----|---------|
| API (PostgREST) | 54321 | http://127.0.0.1:54321 | REST API endpoint |
| PostgreSQL | 54322 | postgresql://postgres:postgres@127.0.0.1:54322/postgres | Direct DB access |
| Studio | 54323 | http://127.0.0.1:54323 | Dashboard UI |
| Inbucket | 54324 | http://127.0.0.1:54324 | Email testing |
| Edge Functions | 54321 | http://127.0.0.1:54321/functions/v1/ | Deno functions |
| Analytics | 54327 | http://127.0.0.1:54327 | Logs & analytics |

---

## Best Practices

### Development Workflow

1. **Always test locally first**
   - Start services
   - Test thoroughly
   - Only deploy when confident

2. **Use hot reload for speed**
   - Keep `functions:serve` running
   - Make changes and save
   - Test immediately

3. **Isolate local changes**
   - Local changes don't affect production
   - `supabase:reset` is safe
   - Test migrations before `db:push`

4. **Keep environments separate**
   - Local: `http://127.0.0.1:54321`
   - Production: `https://oohrdabehxzzwdmpmcfv.supabase.co`
   - Use environment variables to switch

### Security

- ✅ `.env` files are in `.gitignore`
- ✅ Never commit secrets
- ✅ Use `env()` syntax in config.toml
- ✅ Set production secrets via CLI

---

## Additional Resources

- [Supabase Local Development Docs](https://supabase.com/docs/guides/local-development)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli/introduction)
- [Edge Functions Guide](https://supabase.com/docs/guides/functions)
- [Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)

---

## Summary

**Your local development environment is ready!**

1. **Start services:** `npm run supabase:start`
2. **Serve functions:** `npm run functions:serve:chat-v7`
3. **Make changes** → Save → Test instantly
4. **Deploy:** `npm run functions:deploy:chat-v7`

Questions? Check the troubleshooting section or Supabase docs.
