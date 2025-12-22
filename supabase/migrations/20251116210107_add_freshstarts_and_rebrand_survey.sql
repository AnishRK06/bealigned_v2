-- Add FRESHSTARTS alignment code and rebrand survey for multi-code reuse
-- Created: 2025-11-16
-- Purpose:
--   1. Rebrand AFCC25 survey template to be generic "BeAligned Quick Feedback Survey"
--   2. Add FRESHSTARTS alignment code (30-day free trial, unlimited uses)
--   3. Create survey campaigns for both AFCC25 and FRESHSTARTS codes

-- ================================================================
-- 1. UPDATE SURVEY TEMPLATE - Rebrand for Multi-Code Use
-- ================================================================
-- NOTE: This only runs if the template exists (production data, not in fresh local DBs)

UPDATE public.survey_templates
SET
    name = 'Default Post-Reflection Survey',
    title = 'BeAligned Quick Feedback Survey',
    description = 'Help us refine your BeAligned experience by sharing your thoughts after reflections. Takes less than 3 minutes.',
    updated_at = NOW()
WHERE id = 'd1a63386-a35d-47e7-ab3c-8441c548b15b'
  AND EXISTS (SELECT 1 FROM public.survey_templates WHERE id = 'd1a63386-a35d-47e7-ab3c-8441c548b15b');

COMMENT ON COLUMN public.survey_templates.name IS
'Internal identifier for the survey template';

COMMENT ON COLUMN public.survey_templates.title IS
'User-facing title displayed in the survey modal header';

-- ================================================================
-- 2. CREATE AFCC25 ALIGNMENT CODE (if not exists)
-- ================================================================

INSERT INTO public.alignment_codes (
    code,
    user_type,
    description,
    max_uses,
    expires_at,
    subscription_tier,
    trial_days,
    conversion_price,
    regular_price,
    auto_expire_behavior,
    requires_approval,
    app_access_status,
    is_active,
    created_at,
    updated_at
)
VALUES (
    'AFCC25',
    'user',
    'AFCC Conference 2025 - 30 day trial with feedback surveys',
    100,
    NULL,
    'premium',
    30,
    0.00,
    0.00,
    'show_conversion_offer',
    false,
    'full_access',
    true,
    NOW(),
    NOW()
)
ON CONFLICT (code) DO NOTHING;

-- ================================================================
-- 3. CREATE FRESHSTARTS ALIGNMENT CODE
-- ================================================================

INSERT INTO public.alignment_codes (
    code,
    user_type,
    description,
    max_uses,
    expires_at,
    subscription_tier,
    trial_days,
    conversion_price,
    regular_price,
    auto_expire_behavior,
    requires_approval,
    app_access_status,
    is_active,
    created_at,
    updated_at
)
VALUES (
    'FRESHSTARTS',
    'user',
    'Fresh Starts Program - 30 day trial with feedback surveys',
    NULL,
    NULL,
    'premium',
    30,
    0.00,
    0.00,
    'show_conversion_offer',
    false,
    'full_access',
    true,
    NOW(),
    NOW()
)
ON CONFLICT (code) DO NOTHING;

-- ================================================================
-- 4. CREATE AFCC25 SURVEY CAMPAIGN (if not exists)
-- ================================================================
-- NOTE: Only creates campaign if the survey template exists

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
SELECT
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
WHERE NOT EXISTS (
    SELECT 1 FROM public.survey_campaigns
    WHERE name = 'AFCC25 Conference Feedback Campaign'
)
AND EXISTS (
    SELECT 1 FROM public.survey_templates
    WHERE id = 'd1a63386-a35d-47e7-ab3c-8441c548b15b'
);

-- ================================================================
-- 5. CREATE FRESHSTARTS SURVEY CAMPAIGN
-- ================================================================
-- NOTE: Only creates campaign if the survey template exists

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
SELECT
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
WHERE NOT EXISTS (
    SELECT 1 FROM public.survey_campaigns
    WHERE name = 'FRESHSTARTS Program Feedback Campaign'
)
AND EXISTS (
    SELECT 1 FROM public.survey_templates
    WHERE id = 'd1a63386-a35d-47e7-ab3c-8441c548b15b'
);

-- ================================================================
-- VERIFICATION QUERIES (commented out - uncomment to verify)
-- ================================================================

-- Verify survey template update:
-- SELECT id, name, title, description FROM public.survey_templates
-- WHERE id = 'd1a63386-a35d-47e7-ab3c-8441c548b15b';

-- Verify alignment codes:
-- SELECT code, trial_days, conversion_price, max_uses, is_active
-- FROM public.alignment_codes
-- WHERE code IN ('AFCC25', 'FRESHSTARTS');

-- Verify survey campaigns:
-- SELECT
--     sc.name,
--     st.title as survey_title,
--     sc.cadence_rules->>'occurrences' as occurrences,
--     sc.target_segments->'conditions'->0->>'value' as alignment_code
-- FROM public.survey_campaigns sc
-- JOIN public.survey_templates st ON st.id = sc.survey_template_id
-- WHERE sc.name LIKE '%AFCC25%' OR sc.name LIKE '%FRESHSTARTS%';
