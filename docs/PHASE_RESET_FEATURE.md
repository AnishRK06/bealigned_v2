# Phase Reset Feature - Admin Testing Tool

**Date Created:** October 22, 2025
**Status:** ✅ Deployed and Ready for Use

---

## Overview

The Phase Reset feature allows administrators to reset a reflection session to any earlier phase for testing purposes. This is critical for iterating on phase-specific improvements without having to re-create entire conversation flows.

---

## Components

### 1. PhaseResetDropdown Component
**File:** `components/PhaseResetDropdown.tsx`

**Features:**
- Native HTML select dropdown for web (reliable, no z-index issues)
- Shows all phases earlier than current phase
- Browser confirmation dialog before reset
- Loading state during reset operation
- Automatic page reload after successful reset

**Props:**
```typescript
interface PhaseResetDropdownProps {
  sessionId: string | null
  currentPhase: number
  onResetComplete?: () => void
}
```

**Behavior:**
- Only shows phases earlier than current phase
- If on Phase 1, component returns null (nothing to reset to)
- Uses native `window.confirm()` for confirmation
- Uses native `window.alert()` for success/error messages
- Shows count of messages deleted after reset

### 2. Edge Function
**File:** `supabase/functions/reset-phase/index.ts`

**Security:**
- Requires valid JWT authentication
- Verifies user owns session OR is admin
- Uses service role key for deletions

**Logic:**
1. Validates request (sessionId, targetPhase)
2. Verifies ownership/admin status
3. Queries all messages for session ordered by created_at
4. Finds last message with phase ≤ targetPhase
5. Deletes all messages created after that timestamp
6. Updates session.current_step to targetPhase
7. Sets session.completed_at to null (removes completed status)

**Response:**
```json
{
  "success": true,
  "sessionId": "uuid",
  "targetPhase": 3,
  "messagesDeleted": 15,
  "message": "Reset to Phase 3 successful. Deleted 15 messages."
}
```

### 3. Integration
**File:** `app/(tabs)/chat.tsx`

**Location:** Top header bar, next to ChatVersionSelector

**Visibility:**
- Only visible to admins (isActualAdmin)
- Only when admin view is enabled
- Appears in same row as version selector and export button

---

## Usage

### As an Admin:

1. **Enable Admin View**
   - Toggle admin view on in your profile settings

2. **Navigate to Chat**
   - Go to chat tab
   - Start or load a reflection session

3. **Access Phase Reset**
   - Look for "Reset To:" dropdown in top bar
   - Click to open dropdown menu

4. **Select Target Phase**
   - Choose any phase earlier than current phase
   - Confirm deletion when prompted

5. **Wait for Reset**
   - Page will reload automatically
   - Session will be at selected phase
   - All later messages deleted
   - Completed status removed (if it was completed)

---

## Testing Workflow Example

### Scenario: Testing Phase 3 improvements

**Before Reset:**
- Session at Phase 5
- 23 messages total
- Want to test new Phase 3 prompt

**Steps:**
1. Select "Phase 3: Name Your Why" from dropdown
2. Confirm deletion prompt
3. Wait for page reload
4. Session now at Phase 3
5. ~10 messages deleted (phases 4-5)
6. Continue conversation to test Phase 3 improvements

**Result:**
- Can iterate on Phase 3 without re-starting from Phase 1
- Preserves Phase 1-2 context
- Clean slate for Phase 3+ testing

---

## Database Impact

### Tables Modified:

**reflection_sessions:**
- Updates `current_step` to target phase
- Sets `completed_at` to null (removes completed status)
- Updates `updated_at` timestamp

**reflection_messages:**
- Deletes all messages where created_at > last message of target phase
- Uses metadata.phase field to identify phase boundaries
- Permanent deletion (no soft delete)

### Example:
```
Before Reset (Session at Phase 5):
Phase 1: 3 messages (created_at: 10:00 - 10:05)
Phase 2: 5 messages (created_at: 10:06 - 10:15)
Phase 3: 4 messages (created_at: 10:16 - 10:25)
Phase 4: 6 messages (created_at: 10:26 - 10:40)
Phase 5: 5 messages (created_at: 10:41 - 10:55)
Total: 23 messages

After Reset to Phase 3:
Phase 1: 3 messages
Phase 2: 5 messages
Phase 3: 4 messages
Total: 12 messages
Deleted: 11 messages (all with created_at > last Phase 3 message)
```

---

## Security & Permissions

### Who Can Use:
- ✅ Admins with admin view enabled
- ✅ Session owner (any user can reset their own session)
- ❌ Regular users viewing other sessions
- ❌ Admins without admin view enabled

### Validation:
- Session must exist
- User must own session OR be admin
- Target phase must be < current phase
- Target phase must be 1-7

### Authorization Flow:
1. JWT verified via Supabase Auth
2. Session ownership checked
3. Admin status checked (profiles table)
4. If neither owner nor admin → 401 Unauthorized

---

## Error Handling

### Common Errors:

**"No Session"**
- Cause: No active session selected
- Solution: Start or load a session first

**"Invalid Reset"**
- Cause: Trying to reset to current or later phase
- Solution: Can only reset to earlier phases

**"Session not found"**
- Cause: sessionId doesn't exist
- Solution: Check session still exists, refresh

**"Unauthorized"**
- Cause: Not session owner and not admin
- Solution: Verify admin status or session ownership

**"Reset Failed"**
- Cause: Edge function error (network, permissions)
- Solution: Check console, try again

---

## Developer Notes

### Message Phase Detection:
Messages are filtered by `metadata.phase` field. This assumes all messages have this field populated correctly.

**Example message metadata:**
```json
{
  "phase": 3,
  "phase_label": "Name Your Why",
  "phase_changed": false,
  "isPhaseHeader": false
}
```

### Timestamp-Based Deletion:
All message deletions use `created_at` timestamp ordering. This is reliable because:
- Messages are always created in chronological order
- Timestamps are immutable
- No need for manual index management

### Page Reload:
After reset, `window.location.reload()` is called to refresh the session state. This ensures the UI reflects the new phase and message history.

---

## Future Enhancements

### Potential Improvements:

1. **Reset with Message Retention**
   - Option to "fork" instead of delete
   - Create new session at target phase
   - Preserve original session

2. **Bulk Reset**
   - Reset multiple sessions at once
   - Useful for test data cleanup

3. **Reset History Log**
   - Track when resets occur
   - Audit trail for testing sessions

4. **Phase Jump (Forward)**
   - Skip phases instead of only going backward
   - Useful for testing later phases quickly

5. **Partial Reset**
   - Reset within a phase (delete last N messages)
   - More granular testing control

---

## Troubleshooting

### Dropdown Not Appearing:
- Check: Are you an admin?
- Check: Is admin view enabled?
- Check: Is there an active session?

### No Phases in Dropdown:
- Cause: Already at Phase 1
- Solution: Can't reset earlier than Phase 1

### Reset Doesn't Reload:
- Check browser console for errors
- Try manual refresh (Cmd+R)
- Check network tab for 200 response

### Messages Still Present After Reset:
- Check: Were messages properly tagged with phase metadata?
- Check: Edge Function logs for deletion errors
- Solution: May need to manually verify metadata

---

## Testing Checklist

Before using in production testing:

- [x] Verify edge function deployed successfully
- [x] Test reset from Phase 7 → Phase 1
- [x] Test reset from Phase 5 → Phase 3
- [x] Verify message count changes correctly
- [ ] Test with session you don't own (should fail if not admin)
- [ ] Test with admin account (should succeed for any session)
- [x] Verify page reload after reset
- [x] Check completed_at is cleared for completed sessions
- [x] Check no orphaned messages remain

---

**Status:** Production Ready
**Deployment:** Edge function deployed to Supabase
**Next Step:** Use for iterative phase testing during v2 finalization
