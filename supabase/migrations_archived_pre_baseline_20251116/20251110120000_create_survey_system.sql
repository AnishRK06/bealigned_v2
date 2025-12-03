-- ================================================================
-- BeAligned Survey System
-- Comprehensive survey management with targeting, cadence, and notifications
-- ================================================================

-- ================================================================
-- 1. SURVEY TEMPLATES TABLE
-- Defines the structure and questions for surveys
-- ================================================================

CREATE TABLE IF NOT EXISTS survey_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  questions JSONB NOT NULL, -- Array of question objects with type, options, validation
  requires_auth BOOLEAN DEFAULT true, -- false for website/anonymous surveys
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_survey_templates_active ON survey_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_survey_templates_requires_auth ON survey_templates(requires_auth);

COMMENT ON TABLE survey_templates IS 'Survey template definitions with questions and structure';
COMMENT ON COLUMN survey_templates.questions IS 'JSONB array of question objects: [{id, type, question, options, required, followUp}]';
COMMENT ON COLUMN survey_templates.requires_auth IS 'If false, survey can be shown to anonymous users (website)';

-- ================================================================
-- 2. SURVEY CAMPAIGNS TABLE
-- Defines WHO sees a survey, WHEN they see it, and WHERE it appears
-- ================================================================

CREATE TABLE IF NOT EXISTS survey_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_template_id UUID NOT NULL REFERENCES survey_templates(id) ON DELETE CASCADE,

  name TEXT NOT NULL,
  description TEXT,

  -- Targeting: WHO sees this survey
  target_segments JSONB NOT NULL, -- {operator: 'AND'|'OR', conditions: [{type, operator, value}]}

  -- Cadence: WHEN they see it
  cadence_rules JSONB NOT NULL, -- {type: 'occurrence_based'|'time_based'|'one_time'|'lifecycle'|'recurring', ...}

  -- Location: WHERE it appears
  trigger_locations TEXT[] NOT NULL, -- ['reflection_complete', 'deep_think_invoked', 'homepage_visit', etc.]

  -- Campaign window
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,

  -- Priority (higher number = higher priority)
  priority INTEGER DEFAULT 0,

  -- Status
  is_active BOOLEAN DEFAULT true,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_survey_campaigns_template ON survey_campaigns(survey_template_id);
CREATE INDEX IF NOT EXISTS idx_survey_campaigns_active ON survey_campaigns(is_active);
CREATE INDEX IF NOT EXISTS idx_survey_campaigns_dates ON survey_campaigns(starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_survey_campaigns_priority ON survey_campaigns(priority DESC);
CREATE INDEX IF NOT EXISTS idx_survey_campaigns_trigger_locations ON survey_campaigns USING GIN(trigger_locations);

COMMENT ON TABLE survey_campaigns IS 'Campaign configurations that determine survey targeting and cadence';
COMMENT ON COLUMN survey_campaigns.target_segments IS 'JSONB defining who sees survey: alignment_code, user_type, account_age, etc.';
COMMENT ON COLUMN survey_campaigns.cadence_rules IS 'JSONB defining when users see survey: occurrence count, time intervals, etc.';
COMMENT ON COLUMN survey_campaigns.trigger_locations IS 'Array of locations where survey can trigger';

-- ================================================================
-- 3. SURVEY RESPONSES TABLE
-- Stores user responses to surveys
-- ================================================================

CREATE TABLE IF NOT EXISTS survey_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  survey_template_id UUID NOT NULL REFERENCES survey_templates(id) ON DELETE CASCADE,
  survey_campaign_id UUID REFERENCES survey_campaigns(id) ON DELETE SET NULL,

  -- User (nullable for anonymous responses)
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Context: WHERE and WHAT triggered the survey
  trigger_location TEXT NOT NULL,
  context_type TEXT, -- 'reflection', 'website', 'email', 'dashboard', etc.
  context_id UUID, -- reflection_session_id, page_id, etc.

  -- User snapshot at time of response (for analytics)
  user_snapshot JSONB, -- {alignment_code, user_type, days_since_signup, reflection_count, etc.}

  -- The actual responses
  responses JSONB NOT NULL, -- {q1: {value: 'yes', followUp: 'text'}, q2: {values: ['a', 'b']}, ...}

  -- Completion tracking
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,

  -- Metadata
  device_type TEXT,
  user_agent TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_survey_responses_user ON survey_responses(user_id);
CREATE INDEX IF NOT EXISTS idx_survey_responses_template ON survey_responses(survey_template_id);
CREATE INDEX IF NOT EXISTS idx_survey_responses_campaign ON survey_responses(survey_campaign_id);
CREATE INDEX IF NOT EXISTS idx_survey_responses_completed ON survey_responses(completed_at) WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_survey_responses_trigger_location ON survey_responses(trigger_location);
CREATE INDEX IF NOT EXISTS idx_survey_responses_created ON survey_responses(created_at DESC);

COMMENT ON TABLE survey_responses IS 'User responses to surveys';
COMMENT ON COLUMN survey_responses.user_snapshot IS 'Snapshot of user metadata at response time for analytics';
COMMENT ON COLUMN survey_responses.responses IS 'JSONB object with question IDs as keys and response data as values';

-- ================================================================
-- 4. USER SURVEY HISTORY TABLE
-- Tracks what surveys users have seen and completed
-- ================================================================

CREATE TABLE IF NOT EXISTS user_survey_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  survey_campaign_id UUID NOT NULL REFERENCES survey_campaigns(id) ON DELETE CASCADE,

  trigger_location TEXT NOT NULL,
  context_type TEXT,

  -- Occurrence tracking
  context_occurrence_count INTEGER, -- e.g., 3rd reflection
  total_times_shown INTEGER DEFAULT 0,
  total_times_completed INTEGER DEFAULT 0,

  -- Timestamps
  first_shown_at TIMESTAMPTZ,
  last_shown_at TIMESTAMPTZ,
  last_completed_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(user_id, survey_campaign_id, trigger_location)
);

CREATE INDEX IF NOT EXISTS idx_user_survey_history_user_campaign ON user_survey_history(user_id, survey_campaign_id);
CREATE INDEX IF NOT EXISTS idx_user_survey_history_last_shown ON user_survey_history(last_shown_at DESC);

COMMENT ON TABLE user_survey_history IS 'Tracks survey impressions and completions per user';
COMMENT ON COLUMN user_survey_history.context_occurrence_count IS 'Which occurrence (e.g., 3rd reflection) when last shown';

-- ================================================================
-- 5. ADMIN NOTIFICATION PREFERENCES TABLE
-- Controls how admins receive survey response notifications
-- ================================================================

CREATE TABLE IF NOT EXISTS admin_notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Survey response notifications
  survey_responses_in_app BOOLEAN DEFAULT true,
  survey_responses_email BOOLEAN DEFAULT false,
  survey_responses_frequency TEXT DEFAULT 'immediate' CHECK (survey_responses_frequency IN ('immediate', 'daily', 'weekly')),

  -- Other notification types (for future use)
  deep_think_requests_in_app BOOLEAN DEFAULT true,
  deep_think_requests_email BOOLEAN DEFAULT true,

  user_signups_in_app BOOLEAN DEFAULT false,
  user_signups_email BOOLEAN DEFAULT false,

  reflection_milestones_in_app BOOLEAN DEFAULT false,
  reflection_milestones_email BOOLEAN DEFAULT false,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_notif_prefs_user ON admin_notification_preferences(user_id);

COMMENT ON TABLE admin_notification_preferences IS 'Admin notification preferences for various event types';
COMMENT ON COLUMN admin_notification_preferences.survey_responses_frequency IS 'When to send: immediate, daily digest, or weekly summary';

-- ================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ================================================================

-- Survey Templates: Admins can manage, authenticated users can read active ones
ALTER TABLE survey_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all templates" ON survey_templates
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type IN ('admin', 'expert')
    )
  );

CREATE POLICY "Authenticated users can read active templates" ON survey_templates
  FOR SELECT USING (is_active = true AND auth.role() = 'authenticated');

CREATE POLICY "Anonymous users can read active, non-auth-required templates" ON survey_templates
  FOR SELECT USING (is_active = true AND requires_auth = false);

-- Survey Campaigns: Admins can manage, authenticated users can read active ones
ALTER TABLE survey_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all campaigns" ON survey_campaigns
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type IN ('admin', 'expert')
    )
  );

CREATE POLICY "Authenticated users can read active campaigns" ON survey_campaigns
  FOR SELECT USING (is_active = true AND auth.role() = 'authenticated');

-- Survey Responses: Users can insert their own, admins can read all
ALTER TABLE survey_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own responses" ON survey_responses
  FOR INSERT WITH CHECK (
    user_id = auth.uid() OR user_id IS NULL -- Allow anonymous
  );

CREATE POLICY "Users can read own responses" ON survey_responses
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can read all responses" ON survey_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type IN ('admin', 'expert')
    )
  );

-- User Survey History: Users can read own, admins can read all
ALTER TABLE user_survey_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own history" ON user_survey_history
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Admins can read all history" ON user_survey_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type IN ('admin', 'expert')
    )
  );

-- Admin Notification Preferences: Admins can manage own preferences
ALTER TABLE admin_notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage own preferences" ON admin_notification_preferences
  FOR ALL USING (user_id = auth.uid());

-- ================================================================
-- 7. TRIGGERS FOR UPDATED_AT TIMESTAMPS
-- ================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_survey_templates_updated_at BEFORE UPDATE ON survey_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_survey_campaigns_updated_at BEFORE UPDATE ON survey_campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_survey_history_updated_at BEFORE UPDATE ON user_survey_history
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_admin_notification_preferences_updated_at BEFORE UPDATE ON admin_notification_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ================================================================
-- 8. SEED DATA: BeFlow1 Post-Reflection Survey Template
-- ================================================================

INSERT INTO survey_templates (name, title, description, questions, requires_auth, is_active)
VALUES (
  'BeFlow1 Post-Reflection Feedback',
  'BeAligned Quick Feedback Survey',
  'To capture immediate impressions from your BeAligned reflection so we can keep refining tone, creativity, and flow. This should take less than 3 minutes.',
  '[
    {
      "id": "q1",
      "type": "radio",
      "question": "Did BeAligned feel conversational and human?",
      "required": true,
      "options": [
        {"value": "yes", "label": "Yes"},
        {"value": "somewhat", "label": "Somewhat"},
        {"value": "no", "label": "No"}
      ],
      "followUp": {
        "type": "text",
        "question": "(Optional: one short sentence why)",
        "required": false,
        "maxLength": 100
      }
    },
    {
      "id": "q2",
      "type": "checkbox",
      "question": "Where did the experience feel most \"off\" from the BeAligned Beta Lite tone?",
      "required": true,
      "options": [
        {"value": "empathy", "label": "The empathy / tone felt flat"},
        {"value": "repetitive", "label": "The questions felt repetitive"},
        {"value": "generic", "label": "The options were generic or procedural"},
        {"value": "pacing", "label": "The pacing felt rushed or too slow"},
        {"value": "aligned", "label": "None — it felt aligned"}
      ]
    },
    {
      "id": "q3",
      "type": "radio",
      "question": "How creative or personalized did the options feel?",
      "required": true,
      "options": [
        {"value": "very", "label": "Very creative and specific to my situation"},
        {"value": "somewhat", "label": "Somewhat creative but still generic"},
        {"value": "not", "label": "Not creative — felt templated"}
      ]
    },
    {
      "id": "q4",
      "type": "radio",
      "question": "At what point did the conversation lose flow (if at all)?",
      "required": true,
      "options": [
        {"value": "early", "label": "Early (Phases 1-3)"},
        {"value": "mid", "label": "Mid (Phases 4-6)"},
        {"value": "end", "label": "End (Phase 7)"},
        {"value": "none", "label": "It flowed well throughout"}
      ]
    },
    {
      "id": "q5",
      "type": "radio",
      "question": "Which part of BeAligned felt strongest?",
      "required": true,
      "options": [
        {"value": "tone", "label": "Tone and empathy"},
        {"value": "questions", "label": "Reflection questions"},
        {"value": "options", "label": "Creative options"},
        {"value": "deep_think", "label": "Deep Think moment"},
        {"value": "rhythm", "label": "Overall rhythm / containment"}
      ]
    },
    {
      "id": "q6",
      "type": "textarea",
      "question": "If you could change one thing to make BeAligned feel more creative or emotionally accurate, what would it be?",
      "required": false,
      "maxLength": 200,
      "placeholder": "One line response..."
    },
    {
      "id": "q7",
      "type": "text",
      "question": "Final thought: What single word best describes your BeAligned experience today?",
      "required": true,
      "maxLength": 50,
      "placeholder": "One word..."
    }
  ]'::jsonb,
  true,
  true
);

-- ================================================================
-- 9. SEED DATA: BeFlow1 Post-Reflection Campaign
-- ================================================================

INSERT INTO survey_campaigns (
  survey_template_id,
  name,
  description,
  target_segments,
  cadence_rules,
  trigger_locations,
  starts_at,
  ends_at,
  priority,
  is_active
)
SELECT
  id,
  'BeFlow1 Post-Reflection Q4 2025',
  'Capture feedback from BeFlow1 users on their first, third, fifth, and tenth reflections',
  '{
    "operator": "AND",
    "conditions": [
      {
        "type": "alignment_code",
        "operator": "equals",
        "value": "BeFlow1"
      }
    ]
  }'::jsonb,
  '{
    "type": "occurrence_based",
    "occurrences": [1, 3, 5, 10]
  }'::jsonb,
  ARRAY['reflection_complete', 'deep_think_invoked']::TEXT[],
  '2025-11-01 00:00:00+00'::timestamptz,
  '2025-12-31 23:59:59+00'::timestamptz,
  10,
  true
FROM survey_templates
WHERE name = 'BeFlow1 Post-Reflection Feedback';

-- ================================================================
-- MIGRATION COMPLETE
-- ================================================================

COMMENT ON SCHEMA public IS 'Survey system v1.0: Templates, campaigns, responses, history, and admin notifications';
