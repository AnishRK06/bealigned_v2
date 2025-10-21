-- Check recent conversation for phase advancement issues
SELECT
  session_id,
  turn_index,
  phase,
  phase_emoji,
  LEFT(user_input, 60) as user_input_preview,
  LEFT(ai_response, 80) as ai_response_preview,
  readiness,
  phase_advanced,
  next_phase,
  reprompt_count,
  nudge_level,
  advance_reason
FROM conversation_traces
WHERE session_id IN (
  SELECT id FROM reflection_sessions
  WHERE owner_id = (SELECT id FROM auth.users ORDER BY created_at DESC LIMIT 1)
  ORDER BY created_at DESC LIMIT 1
)
ORDER BY turn_index DESC
LIMIT 15;
