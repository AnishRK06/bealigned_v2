-- Seed chat_versions table with production data
-- Created: 2025-11-16
-- Purpose: Populate chat_versions for local testing before removal
-- NOTE: This is temporary - will be removed when chat_version system is eliminated

INSERT INTO public.chat_versions (
    version, display_name, edge_function_name, default_model,
    default_temperature, default_max_tokens, temperature_min, temperature_max,
    max_tokens_cap, phase_token_overrides, scoring_module, retrieval_module,
    prompts_module, is_default, is_admin_only, is_enabled, created_at
) VALUES
    (1, 'v1 – Governance Only', 'chat', 'gpt-4o-mini',
     0.4, 900, 0, 1.2, 1500, NULL, 'scoring/v1', 'retrieval/disabled',
     'prompts/v1', false, true, false, '2025-10-14 11:56:57.129105+00'),

    (2, 'v2 – Production (GPT-Based Governance)', 'chat-v2', 'gpt-4o',
     0.7, 1500, 0, 1.2, 2000, NULL, 'scoring/v2', 'retrieval/disabled',
     'prompts/v2', false, false, true, '2025-10-14 11:56:57.129105+00'),

    (3, 'v3 – Vector Hybrid (Broken - Do Not Use)', 'chat-v3', 'gpt-4o',
     0.7, 1500, 0, 1.2, 2500, NULL, 'scoring/v3', 'retrieval/v3',
     'prompts/v3', false, true, false, '2025-10-14 11:56:57.129105+00'),

    (4, 'v4 – Deep Think (Do Not Use)', 'chat-v4', 'gpt-4o',
     0.7, 2000, 0, 1.2, 3000, NULL, NULL, NULL,
     NULL, false, true, true, '2025-10-22 12:29:02.128922+00'),

    (5, 'v5 – OpenAI Assistant (Test)', 'chat-openai-assistant', 'gpt-4o',
     0.7, 1500, 0, 1.2, 2000, NULL, NULL, NULL,
     NULL, false, false, true, '2025-11-04 14:57:19.399858+00'),

    (6, 'v6 – Responses API (Test)', 'chat-v6', 'gpt-4o',
     0.7, 1500, 0, 1.2, 2000, NULL, NULL, NULL,
     NULL, false, false, true, '2025-11-04 20:47:08.366597+00'),

    (7, 'Responses API v7', 'chat', 'gpt-4o-2024-11-20',
     0.7, 1000, 0, 1.2, 2000, NULL, NULL, NULL,
     NULL, true, false, true, '2025-11-06 14:23:13.119474+00')
ON CONFLICT (version) DO NOTHING;
