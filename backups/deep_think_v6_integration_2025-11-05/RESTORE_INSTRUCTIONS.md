# Deep Think v6 Integration Backup
**Date:** November 5, 2025
**Purpose:** Backup before integrating Deep Think Mode into chat-v6

## Files Backed Up

1. `supabase/functions/chat-v6/index.ts` → `chat-v6-index.ts.backup`
2. `supabase/functions/chat-v6/instructions.ts` → `chat-v6-instructions.ts.backup`
3. `app/(tabs)/chat.tsx` → `chat.tsx.backup`
4. `hooks/useReflectionSession.ts` → `useReflectionSession.ts.backup`

## Restore Instructions

If you need to revert the Deep Think integration:

```bash
cd /Users/robertmann/Projects/bealigned_v2

# Restore Edge Function
cp backups/deep_think_v6_integration_2025-11-05/chat-v6-index.ts.backup supabase/functions/chat-v6/index.ts
cp backups/deep_think_v6_integration_2025-11-05/chat-v6-instructions.ts.backup supabase/functions/chat-v6/instructions.ts

# Restore Frontend
cp backups/deep_think_v6_integration_2025-11-05/chat.tsx.backup "app/(tabs)/chat.tsx"

# Restore Hook (if modified)
cp backups/deep_think_v6_integration_2025-11-05/useReflectionSession.ts.backup hooks/useReflectionSession.ts

# Revert database changes
PGPASSWORD=YyHRGvAWqlnwjTEA psql -h db.oohrdabehxzzwdmpmcfv.supabase.co -p 5432 -d postgres -U postgres -c "UPDATE flow_config SET allow_deepthink = false WHERE phase = 'options';"

# Redeploy Edge Function
npx supabase functions deploy chat-v6

# Restart app
npx expo start --clear
```

## What Changed

### chat-v6/instructions.ts
- Added Deep Think Mode section to INSTRUCTIONS
- Added trigger criteria for AI to offer Deep Think
- Added Deep Think offer format template

### chat-v6/index.ts
- Added `detectDeepThinkTrigger()` function
- Added `handleDeepThinkAcceptance()` function
- Added `extractThreeWhys()` helper
- Added Deep Think detection after AI response
- Added Deep Think acceptance handling before API call

### chat.tsx
- Added Deep Think status banner
- Added countdown timer display
- Added input disabling during Deep Think
- Added aligned insight visual styling
- Added `loadDeepThinkDueDate()` function

### Database
- Updated flow_config: set allow_deepthink = true for 'options' phase

---

**IMPORTANT:** Keep this backup until Deep Think v6 is fully tested and stable in production.
