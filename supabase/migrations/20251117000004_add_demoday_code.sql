-- Add DEMODAY Alignment Code and Survey Campaign
-- Created: 2025-11-17
-- Purpose: Create DEMODAY code for Trina's demo - 30 days free with feedback surveys

-- ================================================================
-- CREATE DEMODAY ALIGNMENT CODE
-- ================================================================

INSERT INTO public.alignment_codes (
    code,
    user_type,
    description,
    max_uses,
    current_uses,
    is_active,
    requires_approval,
    app_access_status,
    post_tour_landing_route,
    subscription_tier,
    trial_days,
    created_at,
    updated_at
)
VALUES (
    'DEMODAY',
    'user',
    'Demo Day - 30-day free trial with full app access for demo participants',
    100,
    0,
    true,
    false,
    'full_access',
    'chat',
    'free',
    30,
    NOW(),
    NOW()
)
ON CONFLICT (code) DO NOTHING;

-- ================================================================
-- CREATE DEMODAY SURVEY CAMPAIGN
-- ================================================================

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
    'DEMODAY Feedback Campaign',
    'Survey campaign for DEMODAY demo participants - collects feedback after reflections 1, 3, 5, and 10',
    '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "DEMODAY", "operator": "equals"}]}'::jsonb,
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
