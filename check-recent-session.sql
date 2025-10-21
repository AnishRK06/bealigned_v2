-- Check the most recent reflection session to see if it's using v3
-- Run this in Supabase SQL Editor

-- 1. Get the most recent session
SELECT
  id,
  chat_version,
  ai_model,
  phase_progression_count,
  current_phase,
  created_at
FROM reflection_sessions
ORDER BY created_at DESC
LIMIT 5;

-- 2. Get conversation traces for the most recent session
-- Replace 'YOUR_SESSION_ID' with the ID from above
SELECT
  turn_index,
  phase,
  phase_emoji,
  user_input,
  LEFT(ai_response, 100) as response_preview,
  model,
  readiness,
  phase_advanced,
  metadata->'data_driven' as is_data_driven,
  metadata->'snippets_used' as snippets_used
FROM conversation_traces
WHERE session_id = 'YOUR_SESSION_ID'  -- Replace with actual session_id
ORDER BY turn_index;

-- 3. Check if get_v3_flows is being called
-- (This would require edge function logs from Supabase dashboard)
