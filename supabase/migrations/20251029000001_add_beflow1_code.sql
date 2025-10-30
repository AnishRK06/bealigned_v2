-- Add BeFlow1 alignment code with 20-user limit and unrestricted access
INSERT INTO alignment_codes (
  code,
  user_type,
  description,
  max_uses,
  subscription_tier,
  trial_days,
  conversion_price,
  regular_price,
  requires_approval,
  is_active,
  app_access_status,
  post_tour_landing_route
) VALUES (
  'BeFlow1',
  'user',
  'BeFlow1 - Unrestricted access code with 20-user limit',
  20, -- max 20 users
  'free',
  0,
  0,
  0,
  false, -- unrestricted - no approval required
  true,
  'full_access', -- full app access
  'chat' -- default landing after tour
) ON CONFLICT (code) DO UPDATE SET
  max_uses = 20,
  requires_approval = false,
  app_access_status = 'full_access',
  description = 'BeFlow1 - Unrestricted access code with 20-user limit',
  updated_at = NOW();

-- Add comment
COMMENT ON TABLE alignment_codes IS
'Alignment codes control user access and onboarding. BeFlow1 provides unrestricted access for up to 20 users.';
