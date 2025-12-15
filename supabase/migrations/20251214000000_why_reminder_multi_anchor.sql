-- =====================================================
-- Multi-Anchor Support for Why Reminders
-- =====================================================
--
-- This migration adds support for users to create up to 3 active anchors
-- Each anchor consists of: Why + Values + Cue
--
-- Changes:
-- 1. Add anchor_name column for naming multiple anchors
-- 2. Add trigger_category to support time/location/action cues
-- 3. Add performance index for active anchor queries
-- 4. Update create_why_reminder RPC function

-- =====================================================
-- ADD COLUMNS
-- =====================================================

ALTER TABLE recurring_notifications
ADD COLUMN IF NOT EXISTS anchor_name TEXT,
ADD COLUMN IF NOT EXISTS trigger_category TEXT CHECK (trigger_category IN ('time', 'location', 'action'));

-- Set default trigger_category for existing records
UPDATE recurring_notifications
SET trigger_category = 'time'
WHERE notification_type_key = 'why_reminder' AND trigger_category IS NULL;

-- =====================================================
-- ADD INDEX FOR PERFORMANCE
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_recurring_notifications_user_active
ON recurring_notifications(user_id, notification_type_key, status)
WHERE status = 'active';

-- =====================================================
-- UPDATE RPC FUNCTION: create_why_reminder
-- =====================================================

-- Drop existing function with exact signature
DROP FUNCTION IF EXISTS create_why_reminder(uuid, text, recurrence_time_pattern, recurrence_time_of_day, time, integer[], varchar);

-- Recreate with new parameters
CREATE OR REPLACE FUNCTION create_why_reminder(
  p_user_id uuid,
  p_why_text text,
  p_time_pattern recurrence_time_pattern DEFAULT 'daily',
  p_time_of_day recurrence_time_of_day DEFAULT 'morning',
  p_custom_time time DEFAULT NULL,
  p_custom_days integer[] DEFAULT NULL,
  p_user_timezone varchar DEFAULT 'America/New_York',
  p_anchor_name text DEFAULT NULL,
  p_trigger_category text DEFAULT 'time',
  p_cue_description text DEFAULT NULL,
  p_values text[] DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_notification_id uuid;
  v_template_data jsonb;
  v_next_occurrence timestamptz;
  v_user_first_name text;
  v_active_count int;
BEGIN
  -- Check how many active why_reminder notifications user already has
  SELECT COUNT(*)
  INTO v_active_count
  FROM recurring_notifications
  WHERE user_id = p_user_id
    AND notification_type_key = 'why_reminder'
    AND status = 'active';

  -- Enforce 3-anchor limit
  IF v_active_count >= 3 THEN
    RAISE EXCEPTION 'User already has 3 active anchors. Archive one before creating a new anchor.';
  END IF;

  -- Get user's first name for template
  SELECT first_name INTO v_user_first_name
  FROM profiles
  WHERE id = p_user_id;

  -- Build template data
  v_template_data := jsonb_build_object(
    'firstName', COALESCE(v_user_first_name, 'there'),
    'whyText', p_why_text,
    'anchorName', p_anchor_name,
    'cueDescription', p_cue_description,
    'values', COALESCE(p_values, ARRAY[]::text[])
  );

  -- Calculate next occurrence based on pattern
  IF p_time_pattern = 'daily' THEN
    v_next_occurrence := date_trunc('day', NOW() AT TIME ZONE p_user_timezone) + interval '1 day' +
      CASE p_time_of_day
        WHEN 'morning' THEN interval '8 hours'
        WHEN 'midday' THEN interval '12 hours'
        WHEN 'evening' THEN interval '20 hours'
        ELSE interval '8 hours'
      END;
  ELSIF p_time_pattern = 'weekly' THEN
    v_next_occurrence := date_trunc('week', NOW() AT TIME ZONE p_user_timezone) + interval '1 week' +
      CASE p_time_of_day
        WHEN 'morning' THEN interval '8 hours'
        WHEN 'midday' THEN interval '12 hours'
        WHEN 'evening' THEN interval '20 hours'
        ELSE interval '8 hours'
      END;
  ELSIF p_time_pattern = 'custom' AND p_custom_time IS NOT NULL THEN
    v_next_occurrence := (NOW() AT TIME ZONE p_user_timezone + interval '1 day')::date + p_custom_time::time;
  ELSE
    v_next_occurrence := NOW() + interval '1 day';
  END IF;

  -- Update user's profile with why_text (keep for backward compatibility)
  UPDATE profiles
  SET your_why = p_why_text,
      updated_at = NOW()
  WHERE id = p_user_id;

  -- Insert or update recurring notification
  INSERT INTO recurring_notifications (
    user_id,
    notification_type_key,
    template_data,
    trigger_type,
    time_pattern,
    time_of_day,
    custom_time,
    custom_days,
    user_timezone,
    next_occurrence_at,
    status,
    anchor_name,
    trigger_category
  ) VALUES (
    p_user_id,
    'why_reminder',
    v_template_data,
    'time',
    p_time_pattern,
    p_time_of_day,
    p_custom_time,
    p_custom_days,
    p_user_timezone,
    v_next_occurrence,
    'active',
    p_anchor_name,
    p_trigger_category
  )
  ON CONFLICT (user_id, notification_type_key)
  WHERE status = 'active' AND anchor_name IS NULL
  DO UPDATE SET
    template_data = EXCLUDED.template_data,
    time_pattern = EXCLUDED.time_pattern,
    time_of_day = EXCLUDED.time_of_day,
    custom_time = EXCLUDED.custom_time,
    custom_days = EXCLUDED.custom_days,
    user_timezone = EXCLUDED.user_timezone,
    next_occurrence_at = EXCLUDED.next_occurrence_at,
    updated_at = NOW(),
    trigger_category = EXCLUDED.trigger_category
  RETURNING id INTO v_notification_id;

  RETURN v_notification_id;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION create_why_reminder(uuid, text, recurrence_time_pattern, recurrence_time_of_day, time, integer[], varchar, text, text, text, text[]) TO authenticated;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON COLUMN recurring_notifications.anchor_name IS 'Optional name for anchor (e.g., "School Transitions", "Communication"). Required when user has multiple anchors.';
COMMENT ON COLUMN recurring_notifications.trigger_category IS 'Category of cue: time (scheduled), location (place-based), or action (behavior-based)';
COMMENT ON FUNCTION create_why_reminder IS 'Creates or updates a why reminder notification. Supports up to 3 active anchors per user.';
