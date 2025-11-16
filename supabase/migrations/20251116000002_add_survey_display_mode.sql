-- Add display_mode to survey_templates
-- Created: 2025-11-16
-- Purpose: Allow surveys to be displayed in single-page or multi-page mode
-- This enables the AFCC25 survey to match the dashboard feedback survey design

-- Add display_mode column to survey_templates table
ALTER TABLE public.survey_templates
ADD COLUMN IF NOT EXISTS display_mode TEXT DEFAULT 'multi-page'
CHECK (display_mode IN ('single-page', 'multi-page'));

COMMENT ON COLUMN public.survey_templates.display_mode IS
'Display mode for survey: single-page (all questions on one scrollable page) or multi-page (one question per screen with navigation)';

-- Update AFCC25 survey to use single-page mode
UPDATE public.survey_templates
SET display_mode = 'single-page'
WHERE name = 'AFCC25 Conference Feedback';

-- Verification query
-- SELECT name, display_mode FROM public.survey_templates WHERE display_mode IS NOT NULL;
