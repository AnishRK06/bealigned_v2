-- =====================================================
-- Fix create_why_reminder ON CONFLICT Error
-- =====================================================
--
-- Problem: The ON CONFLICT clause references a non-existent unique constraint
-- Solution: Remove ON CONFLICT entirely - we want to INSERT new anchors, not update
--
-- This migration recreates the create_why_reminder function without the problematic
-- ON CONFLICT clause to support multi-anchor creation.

-- Drop the existing function with all possible signatures
DROP FUNCTION IF EXISTS create_why_reminder(uuid, text, recurrence_time_pattern, recurrence_time_of_day, time, integer[], varchar, text, text, text, text[]);
DROP FUNCTION IF EXISTS create_why_reminder(uuid, text, recurrence_time_pattern, recurrence_time_of_day, time, integer[], varchar, text, text);
DROP FUNCTION IF EXISTS create_why_reminder(uuid, text, recurrence_time_pattern, recurrence_time_of_day, time, integer[], varchar);

-- Recreate the function without ON CONFLICT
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

  -- Insert new anchor (no ON CONFLICT - just create new record)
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
  RETURNING id INTO v_notification_id;

  RETURN v_notification_id;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION create_why_reminder(uuid, text, recurrence_time_pattern, recurrence_time_of_day, time, integer[], varchar, text, text, text, text[]) TO authenticated;

-- Update comment
COMMENT ON FUNCTION create_why_reminder IS 'Creates a new why reminder notification. Supports up to 3 active anchors per user. Removed ON CONFLICT to support multi-anchor creation.';
