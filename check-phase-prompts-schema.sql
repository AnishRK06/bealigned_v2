-- Check the schema of phase_prompts table
SELECT
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'phase_prompts'
ORDER BY ordinal_position;

-- Also show current data
SELECT
    phase_number,
    phase_name,
    LEFT(response_guidance, 50) as guidance_preview,
    validation_keywords
FROM phase_prompts
ORDER BY phase_number;
