-- =====================================================
-- Add Archived and Deleted Timestamps
-- =====================================================
--
-- Purpose: Add proper timestamps for archiving and deleting why reminders
--
-- Changes:
-- 1. Add archived_at column for tracking when a why was archived
-- 2. Add deleted_at column for soft delete (permanent removal from user view)
-- 3. Update existing archived records to set archived_at

-- Add archived_at column
ALTER TABLE recurring_notifications
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ DEFAULT NULL;

-- Add deleted_at column
ALTER TABLE recurring_notifications
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- Migrate existing archived data (status = 'paused' for why_reminder)
-- Set archived_at to updated_at for existing paused records
UPDATE recurring_notifications
SET archived_at = updated_at
WHERE notification_type_key = 'why_reminder'
  AND status = 'paused'
  AND archived_at IS NULL;

-- Add comments
COMMENT ON COLUMN recurring_notifications.archived_at IS 'Timestamp when the why was archived. Archived whys can be restored.';
COMMENT ON COLUMN recurring_notifications.deleted_at IS 'Timestamp when the why was permanently deleted. Deleted whys are hidden from all views and cannot be restored.';

-- Add index for deleted_at to optimize filtering
CREATE INDEX IF NOT EXISTS idx_recurring_notifications_deleted
ON recurring_notifications(deleted_at)
WHERE deleted_at IS NULL;
