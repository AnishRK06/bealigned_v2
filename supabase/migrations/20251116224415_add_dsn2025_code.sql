-- Add DSN2025 Alignment Code
-- Created: 2025-11-16
-- Purpose: Add DSN2025 promotional code for DSN 2025 program
-- Same configuration as FRESHSTARTS: 30-day trial, surveys at reflections 1,3,5,10

-- Create DSN2025 alignment code
INSERT INTO public.alignment_codes (
    code, user_type, description, max_uses, expires_at,
    subscription_tier, trial_days, conversion_price, regular_price,
    auto_expire_behavior, requires_approval, app_access_status,
    is_active, created_at, updated_at
) VALUES (
    'DSN2025', 'user',
    'DSN 2025 Program - 30 day trial with feedback surveys',
    NULL, NULL, 'premium', 30, 0.00, 0.00,
    'show_conversion_offer', false, 'full_access',
    true, NOW(), NOW()
) ON CONFLICT (code) DO NOTHING;

-- Create DSN2025 survey campaign
-- NOTE: Only creates campaign if the survey template exists
INSERT INTO public.survey_campaigns (
    survey_template_id, name, description,
    target_segments, cadence_rules, trigger_locations,
    starts_at, ends_at, priority, is_active,
    created_at, updated_at
)
SELECT
    'd1a63386-a35d-47e7-ab3c-8441c548b15b'::uuid,
    'DSN2025 Program Feedback Campaign',
    'Survey campaign for DSN 2025 program participants - collects feedback after reflections 1, 3, 5, and 10',
    '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "DSN2025", "operator": "equals"}]}'::jsonb,
    '{"type": "occurrence_based", "occurrences": [1, 3, 5, 10]}'::jsonb,
    ARRAY['reflection_complete', 'deep_think_invoked']::text[],
    NULL, NULL, 10, true, NOW(), NOW()
WHERE NOT EXISTS (
    SELECT 1 FROM public.survey_campaigns
    WHERE name = 'DSN2025 Program Feedback Campaign'
)
AND EXISTS (
    SELECT 1 FROM public.survey_templates
    WHERE id = 'd1a63386-a35d-47e7-ab3c-8441c548b15b'
);
