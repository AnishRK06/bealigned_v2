-- Add 'deep_think_delivered' notification type to notifications table
-- Created: 2025-11-08
-- Purpose: Allow Deep Think completion notifications to be sent to users

-- ============================================
-- STEP 1: Drop existing constraint
-- ============================================
ALTER TABLE notifications
DROP CONSTRAINT IF EXISTS notifications_notification_type_check;

-- ============================================
-- STEP 2: Add new constraint with deep_think_delivered type
-- ============================================
ALTER TABLE notifications
ADD CONSTRAINT notifications_notification_type_check
CHECK (notification_type = ANY (ARRAY[
  'system'::text,
  'milestone'::text,
  'reminder'::text,
  'announcement'::text,
  'message'::text,
  'deep_think_delivered'::text
]));

-- ============================================
-- VERIFICATION QUERY (run after migration)
-- ============================================
-- Verify constraint was updated:
-- SELECT conname, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'notifications'::regclass AND conname LIKE '%type%';

-- Expected: Should include 'deep_think_delivered' in the array
