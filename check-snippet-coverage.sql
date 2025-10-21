-- Check snippet coverage across all phases
-- Shows how many snippets exist per phase and kind

SELECT
  phase,
  kind,
  COUNT(*) as snippet_count,
  STRING_AGG(steward, ', ' ORDER BY steward) as stewards
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase, kind
ORDER BY phase, kind;

-- Summary by phase
SELECT
  phase,
  COUNT(*) as total_snippets,
  COUNT(DISTINCT kind) as unique_kinds,
  STRING_AGG(DISTINCT kind, ', ' ORDER BY kind) as kinds_present
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase
ORDER BY phase;

-- Check for missing critical kinds per phase
SELECT
  'issue' as phase,
  'prompt' as kind,
  COUNT(*) as count
FROM v3_vector.flows
WHERE phase='issue' AND kind='prompt' AND status='approved'
UNION ALL
SELECT 'feelings', 'prompt', COUNT(*) FROM v3_vector.flows WHERE phase='feelings' AND kind='prompt' AND status='approved'
UNION ALL
SELECT 'why', 'prompt', COUNT(*) FROM v3_vector.flows WHERE phase='why' AND kind='prompt' AND status='approved'
UNION ALL
SELECT 'shoes', 'prompt', COUNT(*) FROM v3_vector.flows WHERE phase='shoes' AND kind='prompt' AND status='approved'
UNION ALL
SELECT 'child', 'prompt', COUNT(*) FROM v3_vector.flows WHERE phase='child' AND kind='prompt' AND status='approved'
UNION ALL
SELECT 'choose', 'option_invite', COUNT(*) FROM v3_vector.flows WHERE phase='choose' AND kind='option_invite' AND status='approved'
UNION ALL
SELECT 'message', 'coauthor_seed', COUNT(*) FROM v3_vector.flows WHERE phase='message' AND kind='coauthor_seed' AND status='approved';
