-- =====================================================
-- CENTRALIZED NOTIFICATION ENGINE
-- Foundation for all notification types across the app
-- =====================================================

-- =====================================
-- ENUMS FOR NOTIFICATION SYSTEM
-- =====================================

-- Notification categories
CREATE TYPE notification_category AS ENUM (
  'system',      -- System-generated notifications
  'reflection',  -- Reflection-related (Deep Think delivered, etc.)
  'survey',      -- Survey campaigns
  'admin',       -- Admin messages
  'social',      -- Social interactions (future)
  'billing',     -- Payment/subscription (future)
  'engagement'   -- Re-engagement, Why reminders, etc.
);

-- Notification priority
CREATE TYPE notification_priority AS ENUM (
  'urgent',   -- Immediate attention required
  'high',     -- Important but not urgent
  'normal',   -- Standard notifications
  'low'       -- Can be batched/delayed
);

-- =====================================
-- NOTIFICATION TYPES REGISTRY
-- =====================================

CREATE TABLE notification_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Unique identifier for this notification type
  type_key varchar(100) UNIQUE NOT NULL,

  -- Category and metadata
  category notification_category NOT NULL,
  name text NOT NULL,
  description text,

  -- Default delivery settings
  default_channels text[] DEFAULT ARRAY['in_app'],
  default_priority notification_priority DEFAULT 'normal',

  -- User control
  requires_user_preference boolean DEFAULT true,  -- Can users opt out?

  -- System control
  is_active boolean DEFAULT true,

  -- Audit
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- =====================================
-- NOTIFICATION TEMPLATES
-- =====================================

CREATE TABLE notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Links to notification type
  notification_type_key varchar(100) REFERENCES notification_types(type_key) NOT NULL,

  -- Channel this template is for
  channel varchar(50) NOT NULL,  -- 'email', 'in_app', 'push', 'sms'

  -- Template content (supports {{variable}} substitution)
  subject_template text,
  body_template text NOT NULL,
  html_template text,  -- For email

  -- Template metadata
  variables jsonb DEFAULT '[]',  -- Array of variable names expected
  version integer DEFAULT 1,
  is_active boolean DEFAULT true,

  -- Audit
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),

  UNIQUE(notification_type_key, channel, version)
);

-- =====================================
-- NOTIFICATION QUEUE (UNIFIED)
-- =====================================

CREATE TABLE notification_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What to send
  notification_type_key varchar(100) REFERENCES notification_types(type_key) NOT NULL,

  -- Who to send to
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_email text,  -- Can override user's email

  -- Template data
  template_data jsonb DEFAULT '{}',

  -- How to send
  channels text[] NOT NULL,  -- ['in_app', 'email', 'push', 'sms']
  priority notification_priority DEFAULT 'normal',

  -- When to send
  scheduled_for timestamptz DEFAULT now(),

  -- Reference to source
  reference_type text,
  reference_id uuid,
  action_url text,

  -- Delivery tracking
  status varchar(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  sent_at timestamptz,
  failed_at timestamptz,
  error_message text,
  retry_count integer DEFAULT 0,
  max_retries integer DEFAULT 3,

  -- Delivery status per channel
  delivery_status jsonb DEFAULT '{}',

  -- In-app notification specific
  is_read boolean DEFAULT false,
  read_at timestamptz,

  -- Audit
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indexes for queue processing
CREATE INDEX idx_notification_queue_status ON notification_queue(status);
CREATE INDEX idx_notification_queue_scheduled ON notification_queue(scheduled_for) WHERE status = 'pending';
CREATE INDEX idx_notification_queue_user ON notification_queue(user_id);
CREATE INDEX idx_notification_queue_type ON notification_queue(notification_type_key);

-- =====================================
-- USER NOTIFICATION PREFERENCES
-- =====================================

CREATE TABLE user_notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Global channel preferences
  email_enabled boolean DEFAULT true,
  push_enabled boolean DEFAULT false,
  sms_enabled boolean DEFAULT false,

  -- Per-type preferences (overrides)
  type_preferences jsonb DEFAULT '{}',

  -- Quiet hours
  quiet_hours_enabled boolean DEFAULT false,
  quiet_hours_start time,
  quiet_hours_end time,
  quiet_hours_timezone varchar(50) DEFAULT 'America/New_York',

  -- Audit
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_user_notification_preferences_user ON user_notification_preferences(user_id);

-- =====================================
-- RLS POLICIES
-- =====================================

-- notification_queue policies
ALTER TABLE notification_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
  ON notification_queue FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own in-app notifications"
  ON notification_queue FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all notifications"
  ON notification_queue FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type = 'admin'
    )
  );

-- user_notification_preferences policies
ALTER TABLE user_notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own preferences"
  ON user_notification_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences"
  ON user_notification_preferences FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own preferences"
  ON user_notification_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- =====================================
-- HELPER FUNCTION: send_notification()
-- =====================================

CREATE OR REPLACE FUNCTION send_notification(
  p_notification_type VARCHAR,
  p_user_id UUID DEFAULT NULL,
  p_recipient_email TEXT DEFAULT NULL,
  p_template_data JSONB DEFAULT '{}',
  p_channels TEXT[] DEFAULT NULL,
  p_priority VARCHAR DEFAULT NULL,
  p_scheduled_for TIMESTAMPTZ DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL,
  p_action_url TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  v_notification_id UUID;
  v_notification_type RECORD;
  v_user_preferences RECORD;
  v_final_channels TEXT[];
  v_final_priority notification_priority;
BEGIN
  -- Get notification type details
  SELECT * INTO v_notification_type FROM notification_types WHERE type_key = p_notification_type;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notification type % not found', p_notification_type;
  END IF;

  IF NOT v_notification_type.is_active THEN
    RAISE EXCEPTION 'Notification type % is not active', p_notification_type;
  END IF;

  -- Get user preferences if user_id provided
  IF p_user_id IS NOT NULL THEN
    SELECT * INTO v_user_preferences FROM user_notification_preferences WHERE user_id = p_user_id;

    -- Create default preferences if none exist
    IF NOT FOUND THEN
      INSERT INTO user_notification_preferences (user_id) VALUES (p_user_id)
      RETURNING * INTO v_user_preferences;
    END IF;

    -- Check if user has disabled this notification type
    IF v_notification_type.requires_user_preference AND
       v_user_preferences.type_preferences ? p_notification_type AND
       (v_user_preferences.type_preferences->p_notification_type->>'enabled')::boolean = false THEN
      RAISE NOTICE 'User has disabled notification type %', p_notification_type;
      RETURN NULL;
    END IF;
  END IF;

  -- Determine final channels
  IF p_channels IS NOT NULL THEN
    v_final_channels := p_channels;
  ELSE
    v_final_channels := v_notification_type.default_channels;
  END IF;

  -- Filter channels based on user preferences
  IF p_user_id IS NOT NULL THEN
    IF NOT v_user_preferences.email_enabled THEN
      v_final_channels := array_remove(v_final_channels, 'email');
    END IF;
    IF NOT v_user_preferences.push_enabled THEN
      v_final_channels := array_remove(v_final_channels, 'push');
    END IF;
    IF NOT v_user_preferences.sms_enabled THEN
      v_final_channels := array_remove(v_final_channels, 'sms');
    END IF;
  END IF;

  -- If no channels left, don't create notification
  IF array_length(v_final_channels, 1) IS NULL OR array_length(v_final_channels, 1) = 0 THEN
    RAISE NOTICE 'No delivery channels available for notification type %', p_notification_type;
    RETURN NULL;
  END IF;

  -- Determine priority
  v_final_priority := COALESCE(p_priority::notification_priority, v_notification_type.default_priority);

  -- Create notification in queue
  INSERT INTO notification_queue (
    notification_type_key,
    user_id,
    recipient_email,
    template_data,
    channels,
    priority,
    scheduled_for,
    reference_type,
    reference_id,
    action_url
  ) VALUES (
    p_notification_type,
    p_user_id,
    p_recipient_email,
    p_template_data,
    v_final_channels,
    v_final_priority,
    COALESCE(p_scheduled_for, now()),
    p_reference_type,
    p_reference_id,
    p_action_url
  ) RETURNING id INTO v_notification_id;

  RETURN v_notification_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION send_notification IS 'Central API for creating notifications - handles user preferences and channel selection';

-- =====================================
-- SEED NOTIFICATION TYPES
-- =====================================

INSERT INTO notification_types (type_key, category, name, description, default_channels, default_priority, requires_user_preference) VALUES
  -- Existing notification types
  ('deep_think_delivered', 'reflection', 'Deep Think Delivered', 'When a Deep Think reflection is ready', ARRAY['in_app', 'email'], 'normal', true),
  ('reflection_reminder', 'engagement', 'Reflection Reminder', 'Reminder to complete a reflection', ARRAY['in_app', 'email'], 'normal', true),

  -- Why reminder (new)
  ('why_reminder', 'engagement', 'Why Reminder', 'Reminder of user''s core Why', ARRAY['in_app', 'email'], 'normal', true),

  -- Survey related
  ('survey_invitation', 'survey', 'Survey Invitation', 'Invitation to complete a survey', ARRAY['in_app', 'email'], 'normal', true),
  ('survey_completed', 'survey', 'Survey Completed', 'Confirmation of survey completion', ARRAY['in_app'], 'low', false),

  -- System notifications
  ('welcome', 'system', 'Welcome', 'Welcome message for new users', ARRAY['in_app', 'email'], 'normal', false),
  ('account_verified', 'system', 'Account Verified', 'Email verification confirmation', ARRAY['in_app', 'email'], 'normal', false),

  -- Admin notifications
  ('admin_message', 'admin', 'Admin Message', 'Direct message from admin', ARRAY['in_app', 'email'], 'high', false)
ON CONFLICT (type_key) DO NOTHING;

-- =====================================
-- SEED NOTIFICATION TEMPLATES
-- =====================================

-- Why Reminder Templates
INSERT INTO notification_templates (notification_type_key, channel, subject_template, body_template, html_template, variables) VALUES
  (
    'why_reminder',
    'in_app',
    'Remember Your Why',
    '{{whyText}}',
    NULL,
    '["whyText"]'::jsonb
  ),
  (
    'why_reminder',
    'email',
    'Your Parenting North Star',
    'Hi {{firstName}},

This is your reminder of what matters most:

{{whyText}}

Take a moment to ground yourself in this today.

- BeAligned',
    '<html>
      <body style="font-family: sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #4A90E2;">Your Parenting North Star</h2>
          <p>Hi {{firstName}},</p>
          <p>This is your reminder of what matters most:</p>
          <blockquote style="border-left: 4px solid #4A90E2; padding-left: 16px; margin: 20px 0; font-style: italic; color: #555;">
            {{whyText}}
          </blockquote>
          <p>Take a moment to ground yourself in this today.</p>
          <p style="color: #888; margin-top: 40px;">- BeAligned</p>
        </div>
      </body>
    </html>',
    '["firstName", "whyText"]'::jsonb
  )
ON CONFLICT (notification_type_key, channel, version) DO NOTHING;

-- Deep Think Delivered Template
INSERT INTO notification_templates (notification_type_key, channel, subject_template, body_template, html_template, variables) VALUES
  (
    'deep_think_delivered',
    'email',
    'Your Deep Think Reflection is Ready',
    'Hi {{firstName}},

Your Deep Think reflection "{{reflectionTitle}}" is ready to review.

{{summary}}

Click here to view: {{actionUrl}}

- BeAligned',
    '<html>
      <body style="font-family: sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #4A90E2;">Your Deep Think Reflection is Ready</h2>
          <p>Hi {{firstName}},</p>
          <p>Your Deep Think reflection <strong>{{reflectionTitle}}</strong> is ready to review.</p>
          <p style="margin: 20px 0;">{{summary}}</p>
          <a href="{{actionUrl}}" style="display: inline-block; background: #4A90E2; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px;">View Reflection</a>
          <p style="color: #888; margin-top: 40px;">- BeAligned</p>
        </div>
      </body>
    </html>',
    '["firstName", "reflectionTitle", "summary", "actionUrl"]'::jsonb
  )
ON CONFLICT (notification_type_key, channel, version) DO NOTHING;

COMMENT ON TABLE notification_types IS 'Registry of all notification types in the system';
COMMENT ON TABLE notification_templates IS 'Templates for rendering notifications across different channels';
COMMENT ON TABLE notification_queue IS 'Unified queue for all outgoing notifications';
COMMENT ON TABLE user_notification_preferences IS 'User preferences for notification delivery';
