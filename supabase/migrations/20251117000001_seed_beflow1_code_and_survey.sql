-- Seed BeFlow1 Alignment Code and Survey for Local Testing
-- Created: 2025-11-17
-- Purpose: Add BeFlow1 code, survey template, and campaign for testing

-- ================================================================
-- SEED BEFLOW1 ALIGNMENT CODE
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
    'BeFlow1',
    'user',
    'BeFlow1 Q4 2025 testing cohort - intensive feedback after each of first 10 reflections',
    20,
    0,
    true,
    false,
    'full_access',
    'chat',
    'free',
    0,
    NOW(),
    NOW()
)
ON CONFLICT (code) DO NOTHING;

-- ================================================================
-- SEED BEFLOW1 SURVEY TEMPLATE
-- ================================================================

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
    'fa4f7cb3-c724-4d44-b3eb-bff71bca39a1'::uuid,
    'BeFlow1 Post-Reflection Feedback',
    'BeAligned Quick Feedback Survey',
    'To capture immediate impressions from your BeAligned reflection so we can keep refining tone, creativity, and flow. This should take less than 3 minutes.',
    '[
        {
            "id": "q1",
            "type": "radio",
            "question": "Did BeAligned feel conversational and human?",
            "options": [
                {"value": "yes", "label": "Yes"},
                {"value": "somewhat", "label": "Somewhat"},
                {"value": "no", "label": "No"}
            ],
            "required": true,
            "hasFollowUp": true,
            "followUpQuestion": "What made it feel that way?",
            "followUpPlaceholder": "Optional...",
            "followUpMaxLength": 200
        },
        {
            "id": "q2",
            "type": "checkbox",
            "question": "Where did the experience feel most ''off'' from the BeAligned Beta Lite tone?",
            "options": [
                {"value": "empathy_flat", "label": "Empathy/tone felt flat"},
                {"value": "repetitive", "label": "Questions felt repetitive"},
                {"value": "generic_options", "label": "Options were generic or procedural"},
                {"value": "pacing", "label": "Pacing felt rushed or too slow"},
                {"value": "none", "label": "None — it felt aligned"}
            ],
            "required": false
        },
        {
            "id": "q3",
            "type": "radio",
            "question": "How creative or personalized did the options feel?",
            "options": [
                {"value": "very_creative", "label": "Very creative and specific to my situation"},
                {"value": "somewhat_creative", "label": "Somewhat creative but still generic"},
                {"value": "templated", "label": "Not creative — felt templated"}
            ],
            "required": true
        },
        {
            "id": "q4",
            "type": "radio",
            "question": "At what point did the conversation lose flow (if at all)?",
            "options": [
                {"value": "early", "label": "Early (Phases 1-3)"},
                {"value": "mid", "label": "Mid (Phases 4-6)"},
                {"value": "end", "label": "End (Phase 7)"},
                {"value": "flowed_well", "label": "It flowed well throughout"}
            ],
            "required": true
        },
        {
            "id": "q5",
            "type": "radio",
            "question": "Which part of BeAligned felt strongest?",
            "options": [
                {"value": "tone_empathy", "label": "Tone and empathy"},
                {"value": "questions", "label": "Reflection questions"},
                {"value": "options", "label": "Creative options"},
                {"value": "deep_think", "label": "Deep Think moment"},
                {"value": "rhythm", "label": "Overall rhythm / containment"}
            ],
            "required": true
        },
        {
            "id": "q6",
            "type": "textarea",
            "question": "If you could change one thing to make BeAligned feel more creative or emotionally accurate, what would it be?",
            "placeholder": "Optional feedback...",
            "maxLength": 200,
            "required": false
        },
        {
            "id": "q7",
            "type": "text",
            "question": "Final thought: What single word best describes your BeAligned experience today?",
            "placeholder": "One word...",
            "maxLength": 50,
            "required": true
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
-- SEED BEFLOW1 SURVEY CAMPAIGN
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
    'fa4f7cb3-c724-4d44-b3eb-bff71bca39a1'::uuid,
    'BeFlow1 Post-Reflection Q4 2025',
    'Survey campaign for BeFlow1 testing cohort - collects feedback after each of first 10 reflections',
    '{"operator": "AND", "conditions": [{"type": "alignment_code", "value": "BeFlow1", "operator": "equals"}]}'::jsonb,
    '{"type": "occurrence_based", "occurrences": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}'::jsonb,
    ARRAY['reflection_complete', 'deep_think_invoked']::text[],
    '2025-11-01 00:00:00'::timestamp,
    '2025-12-31 23:59:59'::timestamp,
    10,
    true,
    NOW(),
    NOW()
)
ON CONFLICT DO NOTHING;
