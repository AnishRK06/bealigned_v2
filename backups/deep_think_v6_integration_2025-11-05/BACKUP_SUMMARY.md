# Deep Think v6 Integration - Pre-Change Snapshot

## Current State (Before Changes)

### chat-v6 Status
- ❌ No Deep Think integration
- ❌ No trigger detection logic
- ❌ No Deep Think offer prompts
- Uses simple OpenAI Responses API
- 360 lines total

### Frontend Status
- ✅ Has Deep Think state handling (from v2 era)
- ✅ Can display session.status === 'deep_think_pending'
- ✅ Can disable input during pause
- ❌ No countdown timer visible
- ❌ No aligned insight special styling

### Database Status
- ✅ Tables exist: aligned_insights_queue, guide_deepthink_defs
- ✅ Edge Functions deployed: request-deep-think, deliver-aligned-insight
- ✅ Admin UI exists: DeepThinkQueue component
- ❌ flow_config.allow_deepthink = false for 'options' phase

## What Will Change

1. **chat-v6/instructions.ts** - Add ~60 lines of Deep Think governance
2. **chat-v6/index.ts** - Add ~150 lines of trigger/handling logic
3. **chat.tsx** - Add ~80 lines of UI components
4. **Database** - Single UPDATE to flow_config table

## Rollback Risk: LOW
- All infrastructure exists and is proven
- Changes are additive, not destructive
- Edge Function redeployment is instant
- Database change is reversible
- No schema migrations required

## Testing Plan

### Test Scenario 1: Manual Deep Think Request
1. Create new session
2. Progress through phases naturally
3. In Phase 6, reject options 2 times
4. Verify Deep Think offer appears
5. Accept Deep Think
6. Verify session status changes to 'deep_think_pending'
7. Verify queue entry created
8. Verify 48-hour due date set
9. Verify input disabled
10. Verify countdown timer shows

### Test Scenario 2: Admin Delivery
1. Open Admin → Deep Think Queue
2. Select pending item
3. Review conversation transcript
4. Write aligned insight
5. Deliver insight
6. Verify message appears inline in chat
7. Verify session status back to 'in_progress'
8. Verify input re-enabled
9. Verify user can continue conversation

### Test Scenario 3: Auto-Trigger on Stall
1. Create new session
2. Progress to Phase 6
3. Repeatedly say "I don't know" or "no clue"
4. Verify Deep Think auto-offered
5. Accept and verify queue creation

## Backup Verification

All files backed up successfully:
- ✅ chat-v6-index.ts.backup (360 lines)
- ✅ chat-v6-instructions.ts.backup (136 lines)
- ✅ chat.tsx.backup (2359 lines)
- ✅ useReflectionSession.ts.backup (570 lines)

Backup location: `/Users/robertmann/Projects/bealigned_v2/backups/deep_think_v6_integration_2025-11-05/`

Created: November 5, 2025
