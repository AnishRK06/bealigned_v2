-- Add is_enabled column to chat_versions for showing/hiding versions in selector
-- Only enabled versions will appear in the admin version selector

ALTER TABLE chat_versions
ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT true;

COMMENT ON COLUMN chat_versions.is_enabled IS 'Whether this version appears in the admin version selector';

-- Set initial enabled state: v2 enabled, v1 and v3 disabled
UPDATE chat_versions SET is_enabled = false WHERE version IN (1, 3);
UPDATE chat_versions SET is_enabled = true WHERE version = 2;

-- Ensure v2 is the default
UPDATE chat_versions SET is_default = false WHERE version != 2;
UPDATE chat_versions SET is_default = true WHERE version = 2;
