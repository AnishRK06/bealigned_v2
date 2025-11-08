# V6 Standardization - November 5, 2025

## Major Architecture Simplification

This backup was taken before a major refactoring to standardize the BeAligned app on **v6 ONLY** (chat-v6 edge function with OpenAI gpt-4o).

### What Changed

**Before:**
- Multiple chat versions (v2, v3, v5, v6) with different APIs
- Complex version routing logic
- Version selection UI
- Different initialization patterns per version
- 1348 lines in useReflectionSession.ts
- Bugs: message doubling, clearing issues, version state conflicts

**After:**
- Single chat version: v6 only
- No version routing
- No version selection UI
- Single initialization pattern
- 516 lines in useReflectionSession.ts (62% reduction)
- Clean state management, no version conflicts

### Database Changes

```sql
-- All users defaulted to v6
UPDATE profiles SET default_chat_version = 6;

-- v6 set as default version
UPDATE chat_versions SET is_default = false;
UPDATE chat_versions SET is_default = true WHERE version = 6;
```

### Files Modified

1. **hooks/useReflectionSession.ts**
   - Completely rewritten from scratch
   - Removed all version-specific logic
   - Hard-coded all new sessions to v6
   - Removed getDefaultChatVersion(), getChatFunctionName()
   - Simplified processUserInput() to only call chat-v6
   - Removed v2/v3/v5 initialization branches

2. **app/(tabs)/chat.tsx**
   - Removed CompactVersionSelector import and component
   - Removed VersionBadge displays
   - Removed selectedChatVersion state
   - Removed handleVersionChange function
   - Removed version parameters from startNewSession
   - Simplified preamble display (always v6)

3. **lib/versionRouter.ts** - DELETED
   - No longer needed without version routing

4. **components/CompactVersionSelector.tsx** - DELETED
   - No longer needed without version selection

### Edge Functions

**Kept:**
- `chat-v6/` - The ONLY chat engine (OpenAI Responses API)

**To Be Removed:**
- `chat-v2/` - Old Assistants API implementation
- `chat-v3/` - Vector-based implementation
- `chat-v5/` - Threads API implementation

### Old Sessions

**Strategy:** Keep readable but create new sessions in v6 only

- Old sessions (v2/v3/v5) remain in database
- Can be viewed/exported
- Users cannot send new messages in old sessions
- "New" button always creates v6 sessions

### Restoration Instructions

If you need to revert this refactoring:

```bash
cd /Users/robertmann/Projects/bealigned_v2

# Restore old files
cp backups/v6_standardization_2025-11-05/useReflectionSession.ts hooks/
cp backups/v6_standardization_2025-11-05/chat.tsx "app/(tabs)/"
cp backups/v6_standardization_2025-11-05/versionRouter.ts lib/
cp backups/v6_standardization_2025-11-05/CompactVersionSelector.tsx components/

# Revert database changes
psql ... -c "UPDATE chat_versions SET is_default = false WHERE version = 6;"
psql ... -c "UPDATE chat_versions SET is_default = true WHERE version = 2;"

# Restart
npx expo start --clear
```

### Benefits

✅ **Eliminates version-switching bugs** - No more state conflicts
✅ **62% reduction in hook complexity** - Easier to maintain
✅ **Single chat engine** - One API to debug
✅ **Better performance** - No version checking overhead
✅ **Clearer code paths** - No conditional version logic
✅ **Fixes message doubling** - Clean state management

### Testing Checklist

After refactoring:
- [ ] New session creation works
- [ ] "New" button creates v6 sessions
- [ ] Messages send and receive correctly
- [ ] Phase progression works
- [ ] Old sessions display correctly (read-only)
- [ ] Export PDF works for all versions
- [ ] Copy Reflection works
- [ ] No message doubling
- [ ] No message clearing issues
- [ ] Admin phase reset works

### Known Issues (Pre-Refactor)

These issues existed before the refactoring and prompted this simplification:

1. **Message Doubling** - Old messages not clearing when creating new session
2. **Version State Conflicts** - Different versions had different initialization patterns
3. **Complex State Management** - Version routing added unnecessary complexity
4. **Maintenance Burden** - 4 different chat engines to maintain

All of these should be resolved by the v6-only architecture.

---

**IMPORTANT:** This is a major architectural change. Thoroughly test before removing old edge functions.