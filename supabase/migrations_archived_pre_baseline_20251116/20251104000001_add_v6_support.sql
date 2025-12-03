-- Add support for v6 (OpenAI Responses API)
-- This migration adds the openai_response_id column to track response continuity

-- Add openai_response_id column to reflection_messages
-- This stores the OpenAI response ID from the Responses API
-- Only v6 assistant messages will populate this field
ALTER TABLE reflection_messages
ADD COLUMN openai_response_id TEXT;

-- Add comment explaining the column
COMMENT ON COLUMN reflection_messages.openai_response_id IS
'OpenAI response ID from Responses API (v6 only). Used for conversation continuity via previous_response_id.';

-- Create index for faster lookups of previous response ID
CREATE INDEX idx_reflection_messages_response_id
ON reflection_messages(openai_response_id)
WHERE openai_response_id IS NOT NULL;
