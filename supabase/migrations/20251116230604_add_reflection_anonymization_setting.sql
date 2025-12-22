-- Add Reflection Anonymization Setting
-- Created: 2025-11-16
-- Purpose: Add system setting to control anonymization of user data in admin reflection history
-- Default: enabled (privacy-first for demos and screenshares)

INSERT INTO public.system_settings (
    setting_key,
    setting_value,
    description,
    updated_at
) VALUES (
    'anonymize_reflection_history',
    '{"enabled": true}'::jsonb,
    'Anonymize user names and emails in admin reflection history for privacy during demos and screenshares',
    NOW()
) ON CONFLICT (setting_key) DO NOTHING;
