-- Seed Survey Templates and Campaigns for Local Testing
-- Created: 2025-11-17
-- Purpose: Seed survey template and campaigns from production for AFCC25, FRESHSTARTS, DSN2025
-- NOTE: Local development - ensures surveys work in local environment

-- ================================================================
-- SEED SURVEY TEMPLATE - Default Post-Reflection Survey
-- ================================================================
-- This is the template AFCC25, FRESHSTARTS, and DSN2025 campaigns use

INSERT INTO public.survey_templates (
    id,
    name,
    title,
    description,
    questions,
    requires_auth,
    is_active,
    display_mode,
    created_at,
    updated_at
)
VALUES (
    'd1a63386-a35d-47e7-ab3c-8441c548b15b'::uuid,
    'Default Post-Reflection Survey',
    'BeAligned Quick Feedback Survey',
    'Help us refine your BeAligned experience by sharing your thoughts after reflections. Takes less than 3 minutes.',
    '[
        {
            "id": "q1",
            "type": "scale",
            "question": "How helpful was this session for you?",
            "min": 1,
            "max": 5,
            "minLabel": "Not helpful",
            "maxLabel": "Very helpful",
            "required": true
        },
        {
            "id": "q2",
            "type": "radio",
            "question": "Are you clearer on your next step?",
            "options": [
                {"value": "yes", "label": "Yes"},
                {"value": "somewhat", "label": "Somewhat"},
                {"value": "no", "label": "No"}
            ],
            "required": true
        },
        {
            "id": "q3",
            "type": "text",
            "question": "One word that best describes how you feel now.",
            "placeholder": "One word...",
            "maxLength": 50,
            "required": false
        },
        {
            "id": "q4",
            "type": "textarea",
            "question": "Any ripples of feedback you''d like to add?",
            "placeholder": "Optional feedback...",
            "maxLength": 500,
            "required": false
        }
    ]'::jsonb,
    true,
    true,
    'multi-page',
    NOW(),
    NOW()
)
ON CONFLICT (id) DO NOTHING;

-- ================================================================
-- SEED SURVEY CAMPAIGNS
-- ================================================================

-- 1. AFCC25 Conference Feedback Campaign
INSERT INTO public.survey_campaigns (
    survey_template_id,
    name,
    description,
    target_segments,
    cadence_rules,
    trigger_locations,
    starts_at,
    ends_at,
    priority,
    is_active,
    created_at,
    updated_at
)
VALUES (
    'd1a63386-a35d-47e7-ab3c-8441c548b15b'::uuid,
    'AFCC25 Conference Feedback Campaign',
    'Survey campaign for AFCC25 conference attendees - collects feedback after reflections 1, 3, 5, and 10',
    '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "AFCC25", "operator": "equals"}]}'::jsonb,
    '{"type": "occurrence_based", "occurrences": [1, 3, 5, 10]}'::jsonb,
    ARRAY['reflection_complete', 'deep_think_invoked']::text[],
    NOW(),
    NOW() + INTERVAL '90 days',
    10,
    true,
    NOW(),
    NOW()
)
ON CONFLICT DO NOTHING;

-- 2. FRESHSTARTS Program Feedback Campaign
INSERT INTO public.survey_campaigns (
    survey_template_id,
    name,
    description,
    target_segments,
    cadence_rules,
    trigger_locations,
    starts_at,
    ends_at,
    priority,
    is_active,
    created_at,
    updated_at
)
VALUES (
    'd1a63386-a35d-47e7-ab3c-8441c548b15b'::uuid,
    'FRESHSTARTS Program Feedback Campaign',
    'Survey campaign for Fresh Starts program participants - collects feedback after reflections 1, 3, 5, and 10',
    '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "FRESHSTARTS", "operator": "equals"}]}'::jsonb,
    '{"type": "occurrence_based", "occurrences": [1, 3, 5, 10]}'::jsonb,
    ARRAY['reflection_complete', 'deep_think_invoked']::text[],
    NULL,
    NULL,
    10,
    true,
    NOW(),
    NOW()
)
ON CONFLICT DO NOTHING;

-- 3. DSN2025 Program Feedback Campaign
INSERT INTO public.survey_campaigns (
    survey_template_id,
    name,
    description,
    target_segments,
    cadence_rules,
    trigger_locations,
    starts_at,
    ends_at,
    priority,
    is_active,
    created_at,
    updated_at
)
VALUES (
    'd1a63386-a35d-47e7-ab3c-8441c548b15b'::uuid,
    'DSN2025 Program Feedback Campaign',
    'Survey campaign for DSN2025 program participants - collects feedback after reflections 1, 3, 5, 10',
    '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "DSN2025", "operator": "equals"}]}'::jsonb,
    '{"type": "occurrence_based", "occurrences": [1, 3, 5, 10]}'::jsonb,
    ARRAY['reflection_complete', 'deep_think_invoked']::text[],
    NULL,
    NULL,
    10,
    true,
    NOW(),
    NOW()
)
ON CONFLICT DO NOTHING;
