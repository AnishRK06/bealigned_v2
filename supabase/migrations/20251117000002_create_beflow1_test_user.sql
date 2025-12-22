-- Create BeFlow1 Test User for Local Testing
-- Created: 2025-11-17
-- Purpose: Create test user with BeFlow1 alignment code

-- ================================================================
-- CREATE AUTH USER
-- ================================================================
-- Password: 311smile (hashed with bcrypt)
-- Note: This hash is for '311smile' with bcrypt cost 10

INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
)
VALUES (
    '00000000-0000-0000-0000-000000000000',
    'fff908a5-58c7-4fce-98de-f9f368bfacad'::uuid,
    'authenticated',
    'authenticated',
    'beflow1test@wivstore.com',
    '$2a$06$NYljvoOpCDNHRzUmt36HqeNlMzEf5hVZ1jIjOj1SAwYrJRNFYdFMO',  -- 311smile
    NOW(),
    NULL,
    NULL,
    '{"provider":"email","providers":["email"]}',
    '{}',
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
)
ON CONFLICT (id) DO NOTHING;

-- ================================================================
-- CREATE PROFILE
-- ================================================================

INSERT INTO public.profiles (
    id,
    email,
    first_name,
    last_name,
    user_type,
    is_testing_user,
    alignment_code_used,
    created_at,
    updated_at
)
VALUES (
    'fff908a5-58c7-4fce-98de-f9f368bfacad'::uuid,
    'beflow1test@wivstore.com',
    'BeFlow1',
    'Tester',
    'user',
    true,
    'BeFlow1',
    NOW(),
    NOW()
)
ON CONFLICT (id) DO NOTHING;

-- ================================================================
-- LINK ALIGNMENT CODE
-- ================================================================

INSERT INTO public.user_alignment_codes (
    user_id,
    alignment_code_id,
    code,
    used_at
)
SELECT
    'fff908a5-58c7-4fce-98de-f9f368bfacad'::uuid,
    ac.id,
    ac.code,
    NOW()
FROM public.alignment_codes ac
WHERE ac.code = 'BeFlow1'
ON CONFLICT DO NOTHING;

-- Update alignment code usage count
UPDATE public.alignment_codes
SET current_uses = current_uses + 1
WHERE code = 'BeFlow1';
