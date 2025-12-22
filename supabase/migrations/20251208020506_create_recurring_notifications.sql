-- =====================================================
-- Recurring Notifications System
-- Generic table for ALL recurring notification types
-- (Why reminders, survey campaigns, re-engagement, etc.)
-- =====================================================

-- =====================================
-- ENUMS FOR RECURRENCE PATTERNS
-- =====================================

-- Trigger type (future-proof for location/event)
CREATE TYPE recurrence_trigger_type AS ENUM (
  'time',      -- Phase 1: Time-based only
  'location',  -- Phase 2: Geofence triggers
  'event'      -- Phase 2: Action/event triggers
);

-- Time pattern for flexible scheduling
CREATE TYPE recurrence_time_pattern AS ENUM (
  'daily',           -- Every day
  'weekdays',        -- Monday-Friday
  'weekends',        -- Saturday-Sunday
  'custom_days',     -- Specific days (stored in config)
  'weekly',          -- Once per week
  'monthly',         -- Once per month
  'one_time'         -- Single occurrence (not recurring)
);

-- Time of day presets
CREATE TYPE recurrence_time_of_day AS ENUM (
  'morning',    -- 7:00 AM
  'midday',     -- 12:00 PM
  'afternoon',  -- 3:00 PM
  'evening',    -- 6:00 PM
  'night',      -- 9:00 PM
  'custom'      -- User-specified time
);

-- =====================================
-- RECURRING NOTIFICATIONS TABLE
-- =====================================

CREATE TABLE recurring_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Who this notification is for
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

  -- What type of notification to send (references notification_types.type_key)
  notification_type_key varchar(100) REFERENCES notification_types(type_key) NOT NULL,

  -- Template data that gets passed to notification
  template_data jsonb DEFAULT '{}' NOT NULL,

  -- Reference to source entity (e.g., user's Why, survey campaign, etc.)
  reference_type text,
  reference_id uuid,
  action_url text,

  -- =============================
  -- TRIGGER CONFIGURATION
  -- =============================

  trigger_type recurrence_trigger_type DEFAULT 'time' NOT NULL,

  -- TIME-BASED CONFIGURATION (Phase 1)
  time_pattern recurrence_time_pattern,
  time_of_day recurrence_time_of_day,
  custom_time time,              -- If time_of_day = 'custom'
  custom_days integer[],         -- [0-6] for Sunday-Saturday if pattern = 'custom_days'
  user_timezone varchar(50) DEFAULT 'America/New_York',

  -- LOCATION-BASED CONFIGURATION (Phase 2 - placeholder)
  location_config jsonb,         -- { lat, lng, radius, label }

  -- EVENT-BASED CONFIGURATION (Phase 2 - placeholder)
  event_config jsonb,            -- { event_type, conditions }

  -- =============================
  -- SCHEDULING & TRACKING
  -- =============================

  next_occurrence_at timestamptz, -- Calculated next delivery time
  last_sent_at timestamptz,
  send_count integer DEFAULT 0,

  -- Optional limits
  max_occurrences integer,       -- NULL = unlimited
  end_date timestamptz,          -- Stop sending after this date

  -- =============================
  -- STATUS & METADATA
  -- =============================

  status varchar(50) DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'cancelled')),

  -- Audit
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),

  -- Constraints
  CONSTRAINT valid_time_config CHECK (
    trigger_type != 'time' OR (
      time_pattern IS NOT NULL AND
      time_of_day IS NOT NULL AND
      user_timezone IS NOT NULL
    )
  )
);

-- Indexes
CREATE INDEX idx_recurring_notifications_user ON recurring_notifications(user_id);
CREATE INDEX idx_recurring_notifications_type ON recurring_notifications(notification_type_key);
CREATE INDEX idx_recurring_notifications_next_occurrence ON recurring_notifications(next_occurrence_at)
  WHERE status = 'active';
CREATE INDEX idx_recurring_notifications_trigger_type ON recurring_notifications(trigger_type);
CREATE INDEX idx_recurring_notifications_status ON recurring_notifications(status);

COMMENT ON TABLE recurring_notifications IS 'Generic table for all recurring notification types (Why reminders, surveys, re-engagement, etc.)';
COMMENT ON COLUMN recurring_notifications.notification_type_key IS 'References notification_types - determines what gets sent';
COMMENT ON COLUMN recurring_notifications.template_data IS 'Data to populate notification template (e.g., {whyText, firstName})';
COMMENT ON COLUMN recurring_notifications.trigger_type IS 'How this recurrence is triggered: time/location/event';
COMMENT ON COLUMN recurring_notifications.next_occurrence_at IS 'UTC timestamp when next notification should be created';

-- RLS Policies
ALTER TABLE recurring_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own recurring notifications"
  ON recurring_notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own recurring notifications"
  ON recurring_notifications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own recurring notifications"
  ON recurring_notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own recurring notifications"
  ON recurring_notifications FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all recurring notifications"
  ON recurring_notifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type = 'admin'
    )
  );

-- =====================================
-- FUNCTION: Calculate Next Occurrence
-- =====================================

CREATE OR REPLACE FUNCTION calculate_next_occurrence(
  p_recurring_notification_id UUID
) RETURNS TIMESTAMPTZ AS $$
DECLARE
  v_recurrence RECORD;
  v_base_time TIMESTAMPTZ;
  v_target_time TIME;
  v_next_time TIMESTAMPTZ;
  v_current_day INTEGER;
  v_days_to_add INTEGER;
BEGIN
  -- Get recurrence details
  SELECT * INTO v_recurrence FROM recurring_notifications WHERE id = p_recurring_notification_id;

  IF v_recurrence.trigger_type != 'time' THEN
    RETURN NULL; -- Only calculate for time-based
  END IF;

  -- Check if completed
  IF v_recurrence.max_occurrences IS NOT NULL AND
     v_recurrence.send_count >= v_recurrence.max_occurrences THEN
    -- Mark as completed
    UPDATE recurring_notifications
    SET status = 'completed'
    WHERE id = p_recurring_notification_id;
    RETURN NULL;
  END IF;

  -- Check if past end date
  IF v_recurrence.end_date IS NOT NULL AND now() > v_recurrence.end_date THEN
    -- Mark as completed
    UPDATE recurring_notifications
    SET status = 'completed'
    WHERE id = p_recurring_notification_id;
    RETURN NULL;
  END IF;

  -- Get current time in user's timezone
  v_base_time := now() AT TIME ZONE v_recurrence.user_timezone;

  -- Determine target time of day
  CASE v_recurrence.time_of_day
    WHEN 'morning' THEN v_target_time := '07:00:00';
    WHEN 'midday' THEN v_target_time := '12:00:00';
    WHEN 'afternoon' THEN v_target_time := '15:00:00';
    WHEN 'evening' THEN v_target_time := '18:00:00';
    WHEN 'night' THEN v_target_time := '21:00:00';
    WHEN 'custom' THEN v_target_time := v_recurrence.custom_time;
  END CASE;

  -- Calculate next occurrence based on pattern
  CASE v_recurrence.time_pattern
    WHEN 'one_time' THEN
      -- Single occurrence - if already sent, return NULL
      IF v_recurrence.last_sent_at IS NOT NULL THEN
        UPDATE recurring_notifications SET status = 'completed' WHERE id = p_recurring_notification_id;
        RETURN NULL;
      END IF;
      v_next_time := (v_base_time::date + v_target_time);

    WHEN 'daily' THEN
      -- If today's time has passed, schedule for tomorrow
      IF v_base_time::time > v_target_time THEN
        v_next_time := (v_base_time::date + INTERVAL '1 day' + v_target_time);
      ELSE
        v_next_time := (v_base_time::date + v_target_time);
      END IF;

    WHEN 'weekdays' THEN
      v_current_day := EXTRACT(DOW FROM v_base_time); -- 0=Sunday, 6=Saturday

      -- If today is weekday and time hasn't passed
      IF v_current_day BETWEEN 1 AND 5 AND v_base_time::time <= v_target_time THEN
        v_next_time := (v_base_time::date + v_target_time);
      ELSE
        -- Find next weekday
        IF v_current_day >= 5 THEN
          v_days_to_add := 8 - v_current_day; -- To next Monday
        ELSIF v_current_day = 0 THEN
          v_days_to_add := 1; -- Sunday to Monday
        ELSE
          v_days_to_add := 1;
        END IF;
        v_next_time := (v_base_time::date + (v_days_to_add || ' days')::interval + v_target_time);
      END IF;

    WHEN 'weekends' THEN
      v_current_day := EXTRACT(DOW FROM v_base_time);

      IF v_current_day IN (0, 6) AND v_base_time::time <= v_target_time THEN
        v_next_time := (v_base_time::date + v_target_time);
      ELSE
        -- Find next Saturday
        IF v_current_day = 0 THEN
          v_days_to_add := 6;
        ELSE
          v_days_to_add := (6 - v_current_day);
        END IF;
        IF v_days_to_add = 0 AND v_base_time::time > v_target_time THEN
          v_days_to_add := 7;
        END IF;
        v_next_time := (v_base_time::date + (v_days_to_add || ' days')::interval + v_target_time);
      END IF;

    WHEN 'custom_days' THEN
      -- Find next occurrence from custom_days array
      v_current_day := EXTRACT(DOW FROM v_base_time);

      -- Check if today is in custom_days and time hasn't passed
      IF v_current_day = ANY(v_recurrence.custom_days) AND v_base_time::time <= v_target_time THEN
        v_next_time := (v_base_time::date + v_target_time);
      ELSE
        -- Find next day in custom_days array
        v_days_to_add := NULL;
        FOR i IN 1..7 LOOP
          IF ((v_current_day + i) % 7) = ANY(v_recurrence.custom_days) THEN
            v_days_to_add := i;
            EXIT;
          END IF;
        END LOOP;

        IF v_days_to_add IS NULL THEN
          RAISE EXCEPTION 'No valid days in custom_days array';
        END IF;

        v_next_time := (v_base_time::date + (v_days_to_add || ' days')::interval + v_target_time);
      END IF;

    WHEN 'weekly' THEN
      -- Once per week (same day as created)
      IF v_recurrence.last_sent_at IS NULL THEN
        -- First occurrence
        IF v_base_time::time > v_target_time THEN
          v_next_time := (v_base_time::date + INTERVAL '7 days' + v_target_time);
        ELSE
          v_next_time := (v_base_time::date + v_target_time);
        END IF;
      ELSE
        -- Next week
        v_next_time := (v_recurrence.last_sent_at::date + INTERVAL '7 days' + v_target_time);
      END IF;

    WHEN 'monthly' THEN
      -- Once per month (same day of month)
      IF v_recurrence.last_sent_at IS NULL THEN
        -- First occurrence
        IF v_base_time::time > v_target_time THEN
          v_next_time := (v_base_time::date + INTERVAL '1 month' + v_target_time);
        ELSE
          v_next_time := (v_base_time::date + v_target_time);
        END IF;
      ELSE
        -- Next month
        v_next_time := (v_recurrence.last_sent_at::date + INTERVAL '1 month' + v_target_time);
      END IF;
  END CASE;

  -- Convert back to UTC for storage
  RETURN v_next_time AT TIME ZONE v_recurrence.user_timezone;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calculate_next_occurrence IS 'Calculates next UTC timestamp when recurring notification should fire';

-- =====================================
-- FUNCTION: Calculate Next Occurrence (Inline - no ID required)
-- =====================================

CREATE OR REPLACE FUNCTION calculate_next_occurrence_inline(
  p_time_pattern recurrence_time_pattern,
  p_time_of_day recurrence_time_of_day,
  p_custom_time TIME,
  p_custom_days INTEGER[],
  p_user_timezone VARCHAR,
  p_last_sent_at TIMESTAMPTZ,
  p_send_count INTEGER,
  p_max_occurrences INTEGER,
  p_end_date TIMESTAMPTZ
) RETURNS TIMESTAMPTZ AS $$
DECLARE
  v_base_time TIMESTAMPTZ;
  v_target_time TIME;
  v_next_time TIMESTAMPTZ;
  v_current_day INTEGER;
  v_days_to_add INTEGER;
BEGIN
  -- Check if completed
  IF p_max_occurrences IS NOT NULL AND p_send_count >= p_max_occurrences THEN
    RETURN NULL;
  END IF;

  -- Check if past end date
  IF p_end_date IS NOT NULL AND now() > p_end_date THEN
    RETURN NULL;
  END IF;

  -- Get current time in user's timezone
  v_base_time := now() AT TIME ZONE p_user_timezone;

  -- Determine target time of day
  CASE p_time_of_day
    WHEN 'morning' THEN v_target_time := '07:00:00';
    WHEN 'midday' THEN v_target_time := '12:00:00';
    WHEN 'afternoon' THEN v_target_time := '15:00:00';
    WHEN 'evening' THEN v_target_time := '18:00:00';
    WHEN 'night' THEN v_target_time := '21:00:00';
    WHEN 'custom' THEN v_target_time := p_custom_time;
  END CASE;

  -- Calculate next occurrence based on pattern
  CASE p_time_pattern
    WHEN 'one_time' THEN
      -- Single occurrence
      IF p_last_sent_at IS NOT NULL THEN
        RETURN NULL;
      END IF;
      v_next_time := (v_base_time::date + v_target_time);

    WHEN 'daily' THEN
      -- If today's time has passed, schedule for tomorrow
      IF v_base_time::time > v_target_time THEN
        v_next_time := (v_base_time::date + INTERVAL '1 day' + v_target_time);
      ELSE
        v_next_time := (v_base_time::date + v_target_time);
      END IF;

    WHEN 'weekdays' THEN
      v_current_day := EXTRACT(DOW FROM v_base_time);

      IF v_current_day BETWEEN 1 AND 5 AND v_base_time::time <= v_target_time THEN
        v_next_time := (v_base_time::date + v_target_time);
      ELSE
        IF v_current_day >= 5 THEN
          v_days_to_add := 8 - v_current_day;
        ELSIF v_current_day = 0 THEN
          v_days_to_add := 1;
        ELSE
          v_days_to_add := 1;
        END IF;
        v_next_time := (v_base_time::date + (v_days_to_add || ' days')::interval + v_target_time);
      END IF;

    WHEN 'weekends' THEN
      v_current_day := EXTRACT(DOW FROM v_base_time);

      IF v_current_day IN (0, 6) AND v_base_time::time <= v_target_time THEN
        v_next_time := (v_base_time::date + v_target_time);
      ELSE
        IF v_current_day = 0 THEN
          v_days_to_add := 6;
        ELSE
          v_days_to_add := (6 - v_current_day);
        END IF;
        IF v_days_to_add = 0 AND v_base_time::time > v_target_time THEN
          v_days_to_add := 7;
        END IF;
        v_next_time := (v_base_time::date + (v_days_to_add || ' days')::interval + v_target_time);
      END IF;

    WHEN 'custom_days' THEN
      v_current_day := EXTRACT(DOW FROM v_base_time);

      IF v_current_day = ANY(p_custom_days) AND v_base_time::time <= v_target_time THEN
        v_next_time := (v_base_time::date + v_target_time);
      ELSE
        v_days_to_add := NULL;
        FOR i IN 1..7 LOOP
          IF ((v_current_day + i) % 7) = ANY(p_custom_days) THEN
            v_days_to_add := i;
            EXIT;
          END IF;
        END LOOP;

        IF v_days_to_add IS NULL THEN
          RAISE EXCEPTION 'No valid days in custom_days array';
        END IF;

        v_next_time := (v_base_time::date + (v_days_to_add || ' days')::interval + v_target_time);
      END IF;

    WHEN 'weekly' THEN
      IF p_last_sent_at IS NULL THEN
        IF v_base_time::time > v_target_time THEN
          v_next_time := (v_base_time::date + INTERVAL '7 days' + v_target_time);
        ELSE
          v_next_time := (v_base_time::date + v_target_time);
        END IF;
      ELSE
        v_next_time := (p_last_sent_at::date + INTERVAL '7 days' + v_target_time);
      END IF;

    WHEN 'monthly' THEN
      IF p_last_sent_at IS NULL THEN
        IF v_base_time::time > v_target_time THEN
          v_next_time := (v_base_time::date + INTERVAL '1 month' + v_target_time);
        ELSE
          v_next_time := (v_base_time::date + v_target_time);
        END IF;
      ELSE
        v_next_time := (p_last_sent_at::date + INTERVAL '1 month' + v_target_time);
      END IF;
  END CASE;

  -- Convert back to UTC for storage
  RETURN v_next_time AT TIME ZONE p_user_timezone;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- =====================================
-- TRIGGER: Auto-calculate on insert/update
-- =====================================

CREATE OR REPLACE FUNCTION trigger_calculate_next_occurrence()
RETURNS TRIGGER AS $$
DECLARE
  v_calculated_time TIMESTAMPTZ;
BEGIN
  -- Only calculate for time-based triggers
  IF NEW.trigger_type != 'time' THEN
    RETURN NEW;
  END IF;

  -- Calculate inline for INSERT (before ID exists)
  IF TG_OP = 'INSERT' THEN
    -- Inline calculation for INSERT
    NEW.next_occurrence_at := calculate_next_occurrence_inline(
      NEW.time_pattern,
      NEW.time_of_day,
      NEW.custom_time,
      NEW.custom_days,
      NEW.user_timezone,
      NEW.last_sent_at,
      NEW.send_count,
      NEW.max_occurrences,
      NEW.end_date
    );
  -- For UPDATE, check if config changed
  ELSIF (OLD.time_pattern IS DISTINCT FROM NEW.time_pattern) OR
        (OLD.time_of_day IS DISTINCT FROM NEW.time_of_day) OR
        (OLD.custom_time IS DISTINCT FROM NEW.custom_time) OR
        (OLD.custom_days IS DISTINCT FROM NEW.custom_days) OR
        (OLD.user_timezone IS DISTINCT FROM NEW.user_timezone) OR
        (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'active') THEN
    NEW.next_occurrence_at := calculate_next_occurrence_inline(
      NEW.time_pattern,
      NEW.time_of_day,
      NEW.custom_time,
      NEW.custom_days,
      NEW.user_timezone,
      NEW.last_sent_at,
      NEW.send_count,
      NEW.max_occurrences,
      NEW.end_date
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_recurring_notification_calculate_next
  BEFORE INSERT OR UPDATE ON recurring_notifications
  FOR EACH ROW
  EXECUTE FUNCTION trigger_calculate_next_occurrence();

-- =====================================
-- HELPER FUNCTION: Create Why Reminder
-- =====================================

CREATE OR REPLACE FUNCTION create_why_reminder(
  p_user_id UUID,
  p_why_text TEXT,
  p_time_pattern recurrence_time_pattern,
  p_time_of_day recurrence_time_of_day,
  p_custom_time TIME DEFAULT NULL,
  p_custom_days INTEGER[] DEFAULT NULL,
  p_user_timezone VARCHAR DEFAULT 'America/New_York'
) RETURNS UUID AS $$
DECLARE
  v_reminder_id UUID;
  v_profile RECORD;
BEGIN
  -- Get user profile
  SELECT first_name INTO v_profile FROM profiles WHERE id = p_user_id;

  -- Update profile with Why text
  UPDATE profiles
  SET your_why = p_why_text,
      updated_at = now()
  WHERE id = p_user_id;

  -- Create recurring notification
  INSERT INTO recurring_notifications (
    user_id,
    notification_type_key,
    template_data,
    reference_type,
    trigger_type,
    time_pattern,
    time_of_day,
    custom_time,
    custom_days,
    user_timezone,
    status,
    created_by
  ) VALUES (
    p_user_id,
    'why_reminder',
    jsonb_build_object(
      'firstName', v_profile.first_name,
      'whyText', p_why_text,
      'cueLabel', format_recurrence_label(p_time_pattern, p_time_of_day, p_custom_time, p_custom_days),
      'actionUrl', 'https://bealigned.app/dashboard'
    ),
    'profile_why',
    'time',
    p_time_pattern,
    p_time_of_day,
    p_custom_time,
    p_custom_days,
    p_user_timezone,
    'active',
    p_user_id
  ) RETURNING id INTO v_reminder_id;

  RETURN v_reminder_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION create_why_reminder IS 'Helper function to create Why reminder with proper template data';

-- =====================================
-- HELPER FUNCTION: Format Recurrence Label
-- =====================================

CREATE OR REPLACE FUNCTION format_recurrence_label(
  p_time_pattern recurrence_time_pattern,
  p_time_of_day recurrence_time_of_day,
  p_custom_time TIME DEFAULT NULL,
  p_custom_days INTEGER[] DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
  v_pattern_text TEXT;
  v_time_text TEXT;
BEGIN
  -- Pattern text
  CASE p_time_pattern
    WHEN 'daily' THEN v_pattern_text := 'Every day';
    WHEN 'weekdays' THEN v_pattern_text := 'Every weekday';
    WHEN 'weekends' THEN v_pattern_text := 'Every weekend';
    WHEN 'weekly' THEN v_pattern_text := 'Every week';
    WHEN 'monthly' THEN v_pattern_text := 'Every month';
    WHEN 'one_time' THEN v_pattern_text := 'One time';
    WHEN 'custom_days' THEN
      -- Format custom days (e.g., "Mon, Wed, Fri")
      v_pattern_text := array_to_string(
        ARRAY(
          SELECT CASE day
            WHEN 0 THEN 'Sun'
            WHEN 1 THEN 'Mon'
            WHEN 2 THEN 'Tue'
            WHEN 3 THEN 'Wed'
            WHEN 4 THEN 'Thu'
            WHEN 5 THEN 'Fri'
            WHEN 6 THEN 'Sat'
          END
          FROM unnest(p_custom_days) day
          ORDER BY day
        ),
        ', '
      );
  END CASE;

  -- Time text
  CASE p_time_of_day
    WHEN 'morning' THEN v_time_text := 'morning (7:00 AM)';
    WHEN 'midday' THEN v_time_text := 'at noon';
    WHEN 'afternoon' THEN v_time_text := 'afternoon (3:00 PM)';
    WHEN 'evening' THEN v_time_text := 'evening (6:00 PM)';
    WHEN 'night' THEN v_time_text := 'at night (9:00 PM)';
    WHEN 'custom' THEN v_time_text := 'at ' || to_char(p_custom_time, 'HH12:MI AM');
  END CASE;

  RETURN v_pattern_text || ' ' || v_time_text;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

COMMENT ON FUNCTION format_recurrence_label IS 'Formats human-readable label for recurrence pattern (e.g., "Every weekday morning")';
