-- Force all sessions to use v2 and mark old sessions as completed
-- This ensures fresh start with v2 for all users

-- Mark all existing in_progress sessions as completed
UPDATE reflection_sessions
SET status = 'completed'
WHERE status = 'in_progress';

-- Update all sessions to v2 (in case any are still on v3)
UPDATE reflection_sessions
SET chat_version = 2
WHERE chat_version != 2;

-- Update profiles to default to v2
UPDATE profiles
SET default_chat_version = 2
WHERE default_chat_version IS NULL OR default_chat_version = 3;
