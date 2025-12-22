-- Rename DSN2025 to DSNCOMMUNITY
-- Created: 2025-11-17
-- Purpose: Rebrand DSN2025 alignment code to DSNCOMMUNITY per Trina's request

-- ================================================================
-- UPDATE ALIGNMENT CODE
-- ================================================================

UPDATE public.alignment_codes
SET
    code = 'DSNCOMMUNITY',
    description = 'Divorce Support Network Community - Full app access for DSN community members',
    updated_at = NOW()
WHERE code = 'DSN2025';

-- ================================================================
-- UPDATE USER ALIGNMENT CODE ASSOCIATIONS
-- ================================================================

UPDATE public.user_alignment_codes
SET
    code = 'DSNCOMMUNITY',
    updated_at = NOW()
WHERE code = 'DSN2025';

-- ================================================================
-- UPDATE PROFILE RECORDS
-- ================================================================

UPDATE public.profiles
SET
    alignment_code_used = 'DSNCOMMUNITY',
    updated_at = NOW()
WHERE alignment_code_used = 'DSN2025';

-- ================================================================
-- UPDATE SURVEY CAMPAIGN TARGETING
-- ================================================================

UPDATE public.survey_campaigns
SET
    name = 'DSNCOMMUNITY Program Feedback Campaign',
    description = 'Survey campaign for Divorce Support Network community members - collects feedback after reflections 1, 3, 5, 10',
    target_segments = '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "DSNCOMMUNITY", "operator": "equals"}]}'::jsonb,
    updated_at = NOW()
WHERE target_segments->>'conditions' LIKE '%DSN2025%';
