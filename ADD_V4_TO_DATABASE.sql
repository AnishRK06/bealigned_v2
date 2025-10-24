-- Add Chat v4 - Database-driven model with Deep Think
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/sql/new

INSERT INTO chat_versions (
  version,
  display_name,
  edge_function_name,
  default_model,
  default_temperature,
  default_max_tokens,
  temperature_min,
  temperature_max,
  max_tokens_cap,
  is_default,
  is_admin_only,
  is_enabled
)
VALUES (
  4,
  'v4 – Deep Think (Do Not Use)',
  'chat-v4',
  'gpt-4o',
  0.7,
  2000,
  0,
  1.2,
  3000,
  false,
  true,
  true
);

-- Verify it was added
SELECT version, display_name, is_enabled, is_default, is_admin_only
FROM chat_versions
ORDER BY version;
