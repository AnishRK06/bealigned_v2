# BeAligned v6 Working Snapshot
**Date:** November 4, 2025, 10:00 PM PST
**Status:** ✅ WORKING PERFECTLY - Snapshot taken before governance updates

## What's Working in This Version

### Core Functionality
- ✅ **OpenAI Responses API Integration** - Using gpt-4o-2024-11-20 model
- ✅ **7-Phase BeAligned Flow** - Proper phase progression tracking
- ✅ **Phase Tracker UI** - Automatically updates as conversation progresses
- ✅ **Preamble Greeting System** - Randomized warm greetings with ✨ emojis
- ✅ **Auto-Initialization** - Auto-sends "I'm ready to start reflecting..." to trigger Phase 1
- ✅ **Phase Emojis** - Nature-themed emojis (🌿 🌊 🌞 etc.) display in phase headers
- ✅ **Enhanced Card Design** - Significant, elegant preamble card with proper spacing

### Model Configuration
- **Model:** `gpt-4o-2024-11-20`
- **Temperature:** 0.7
- **Top P:** 1
- **Max Tokens:** Unlimited (matches Assistant API defaults)
- **Response Format:** JSON object
- **Continuity:** Uses `previous_response_id` for conversation context

### Database Schema
- **Table:** `chat_versions` with v6 row where `is_default = true`
- **Messages:** Store `openai_response_id` for continuity
- **Sessions:** Track `current_step` (phase number 1-7)
- **Metadata:** Includes phase name, readiness score, model info

### UI/UX Features
1. **Preamble Greeting**
   - Displays at top of new v6 sessions
   - Flanked with ✨ sparkle emojis
   - Randomized from 10 warm messages
   - Elegant white card with strong shadow

2. **Auto-Prompt Message**
   - "I'm ready to start reflecting..."
   - Visible user message (not hidden)
   - Triggers AI Phase 1 response automatically

3. **Phase Markers**
   - Display phase emoji + label
   - Colored backgrounds per phase
   - Appear in conversation flow

4. **Version Badge**
   - Teal "v6" badge in header
   - Distinguishes v6 from v2/v5 sessions

## File Inventory

### Edge Function (`edge_functions/chat-v6/`)
- **index.ts** (363 lines) - Main API handler with Responses API integration
- **instructions.ts** (183 lines) - Simplified BeAligned instructions
  - `INSTRUCTIONS` constant (100 lines) - Operational instructions
  - `KNOWLEDGE` constant (31 lines) - BeH2O principles
  - `PROMPTS` constant (49 lines) - Phase-specific prompts
- **deno.json** - Deno runtime dependencies

### Frontend Integration (`frontend/`)

**Hooks:**
- `useReflectionSession.ts` - Session management with v6 auto-initialization (lines 429-442)

**App:**
- `chat.tsx` - Main chat UI with:
  - Preamble greeting rendering (lines 1294-1298)
  - Enhanced card styles (lines 2110-2136)
  - Message display

**Lib:**
- `versionRouter.ts` - Database-driven version routing
- `welcomePrompts.ts` - 10 preamble greetings array

**Components:**
- `PhaseMarker.tsx` - Phase display with emoji support

### Master Instructions (Reference) (`master_instructions/`)
- `instructions.md` (56 lines) - Core operational instructions
- `knowledge.md` (34 lines) - BeH2O principles and BeAligned mindset
- `prompts.md` (51 lines) - Phase prompts
- `guide_short.md` (789 lines) - **NOT CURRENTLY USED IN V6**

## Key Implementation Details

### Phase Number Extraction
Dynamic regex-based extraction from PROMPTS constant:
```typescript
function getPhaseNumber(phaseName: string): number {
  // Matches "# **Phase N: Title**" pattern
  const phaseHeaders = PROMPTS.match(/# \*\*Phase (\d+):[^*]+\*\*/g)
  // Returns number or defaults to 1
}
```

### V6 Auto-Initialization (useReflectionSession.ts:429-442)
```typescript
if (defaultVersion === 6) {
  setMessages([])
  setTimeout(async () => {
    await sendMessage("I'm ready to start reflecting...")
  }, 500)
}
```

### Preamble Display (chat.tsx:1294-1298)
```typescript
{preambleGreeting && session?.chatVersion === 6 && (
  <View style={styles.preambleCard}>
    <Text style={styles.preambleTextCard}>
      ✨ {preambleGreeting} ✨
    </Text>
  </View>
)}
```

## Known Issues (Not Critical)

1. **Duplicate Messages** - Messages are saved twice:
   - Once by edge function (correct)
   - Once by client-side hook (redundant)
   - Impact: Database bloat, but doesn't affect functionality

2. **Simplified Instructions** - Using 183 lines instead of full 789-line guide:
   - Missing comprehensive governance from `guide_short.md`
   - AI still performs well with simplified version
   - May lack some edge case handling

## Performance Metrics

- **Response Time:** ~3-4 seconds (OpenAI API call)
- **Phase Transitions:** Smooth and automatic
- **UI Responsiveness:** Excellent
- **Error Rate:** Minimal
- **Cache Hit Rate:** 40-80% (OpenAI caching)

## Test Session Reference

**Working Session ID:** `4e3502eb-1c3e-420a-8cc7-f0620849f578`
- Proper phase progression
- Good AI response quality
- Phase tracker updated correctly
- Natural conversation flow

## Restoration Instructions

If you need to restore this working version:

### 1. Copy Files Back
```bash
cd /Users/robertmann/Projects/bealigned_v2

# Edge function
cp -r backups/v6_working_snapshot_2025-11-04/edge_functions/chat-v6/* supabase/functions/chat-v6/

# Frontend
cp backups/v6_working_snapshot_2025-11-04/frontend/hooks/useReflectionSession.ts hooks/
cp backups/v6_working_snapshot_2025-11-04/frontend/app/chat.tsx "app/(tabs)/"
cp backups/v6_working_snapshot_2025-11-04/frontend/lib/* lib/
cp backups/v6_working_snapshot_2025-11-04/frontend/components/* components/
```

### 2. Redeploy Edge Function
```bash
npx supabase functions deploy chat-v6
```

### 3. Restart Expo
```bash
npx expo start --clear
```

### 4. Verify Database Settings
```sql
-- Ensure v6 is default version
SELECT * FROM chat_versions WHERE version = 6;
-- Should show: is_default = true
```

## What Changed After This Snapshot

After this snapshot, the plan was to:
1. Replace `instructions.ts` with full 789-line `guide_short.md` content
2. Fix duplicate message saving issue
3. Test against GPT samples for quality validation

If those changes caused issues, this snapshot represents the last known working state.

## Technical Notes

### Why This Version Works Well
- Simplified instructions (183 lines) are focused and clear
- OpenAI's natural language understanding compensates for missing governance
- Phase prompts provide sufficient guidance
- BeH2O principles are well-articulated

### When to Use This Snapshot
- If governance updates cause AI to lose phase discipline
- If responses become too verbose or lose natural flow
- If phase progression breaks
- If response quality degrades

### When NOT to Use This Snapshot
- If you need comprehensive edge case handling
- If you need detailed governance rules
- If simplified instructions cause issues that full governance would solve

## Contact/Debug Info

- **Git Commit:** (Create git commit after snapshot for version control)
- **Database Host:** `db.oohrdabehxzzwdmpmcfv.supabase.co`
- **Edge Function Region:** US West
- **Model:** gpt-4o-2024-11-20

---

**IMPORTANT:** This snapshot was created when v6 was "working perfectly" according to user testing. Use this as a safe reversion point if future changes introduce regressions.
