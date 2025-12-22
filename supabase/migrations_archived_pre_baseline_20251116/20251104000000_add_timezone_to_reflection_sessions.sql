-- Add timezone column to reflection_sessions table
ALTER TABLE reflection_sessions
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'America/Chicago';

-- Update all existing sessions to Central Time
UPDATE reflection_sessions
SET timezone = 'America/Chicago'
WHERE timezone IS NULL;

-- Add comment
COMMENT ON COLUMN reflection_sessions.timezone IS 'IANA timezone identifier for the user''s timezone when the session was created';
