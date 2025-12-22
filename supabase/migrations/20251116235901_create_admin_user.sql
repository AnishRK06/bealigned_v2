-- Create Admin User for Local Testing
-- Created: 2025-11-16
-- Purpose: Create ksmotomann@gmail.com admin user with AFCC25 code
-- NOTE: Local development only - not for production deployment

-- Create auth user with encrypted password (311smile)
-- Only create if user doesn't already exist
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    -- Check if user exists
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'ksmotomann@gmail.com';

    -- If not exists, create user
    IF v_user_id IS NULL THEN
        INSERT INTO auth.users (
            id,
            instance_id,
            email,
            encrypted_password,
            email_confirmed_at,
            created_at,
            updated_at,
            raw_app_meta_data,
            raw_user_meta_data,
            is_super_admin,
            role,
            aud,
            confirmation_token,
            recovery_token,
            email_change_token_new,
            email_change
        ) VALUES (
            gen_random_uuid(),
            '00000000-0000-0000-0000-000000000000',
            'ksmotomann@gmail.com',
            crypt('311smile', gen_salt('bf')),
            NOW(),
            NOW(),
            NOW(),
            '{"provider": "email", "providers": ["email"]}',
            '{}',
            false,
            'authenticated',
            'authenticated',
            '',
            '',
            '',
            ''
        );
    END IF;
END $$;

-- Create profile for admin user
INSERT INTO public.profiles (
    id,
    email,
    first_name,
    last_name,
    user_type,
    alignment_code_used,
    requires_legal_acknowledgment,
    terms_acknowledged_at,
    privacy_acknowledged_at,
    tour_completed_at,
    approval_status,
    created_at,
    updated_at
)
SELECT
    id,
    'ksmotomann@gmail.com',
    'Kevin',
    'Mann',
    'admin',
    'AFCC25',
    false,
    NOW(),
    NOW(),
    NOW(),
    'approved',
    NOW(),
    NOW()
FROM auth.users
WHERE email = 'ksmotomann@gmail.com'
ON CONFLICT (id) DO NOTHING;
