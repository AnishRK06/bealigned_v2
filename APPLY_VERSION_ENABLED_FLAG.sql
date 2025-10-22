-- Run this in Supabase SQL Editor to enable version selector feature
-- This adds is_enabled column and sets v2 as the only enabled version

-- Add is_enabled column
ALTER TABLE chat_versions
ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT true;

-- Set initial enabled state: only v2 enabled
UPDATE chat_versions SET is_enabled = false WHERE version IN (1, 3);
UPDATE chat_versions SET is_enabled = true WHERE version = 2;

-- Ensure v2 is the default
UPDATE chat_versions SET is_default = false WHERE version != 2;
UPDATE chat_versions SET is_default = true WHERE version = 2;

-- Verify results
SELECT version, display_name, is_enabled, is_default
FROM chat_versions
ORDER BY version;
