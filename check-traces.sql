-- Check conversation traces for the most recent v3 session
-- This will show us if data-driven path is executing

SELECT
  turn_index,
  phase,
  model,
  LEFT(ai_response, 80) as response_preview,
  readiness,
  phase_advanced,
  metadata->'data_driven' as is_data_driven,
  metadata->'snippets_used' as snippets_used,
  created_at
FROM conversation_traces
WHERE session_id = '13fe2180-2ce2-46cc-9e47-308a73da7a6e'  -- Most recent session
ORDER BY turn_index;
