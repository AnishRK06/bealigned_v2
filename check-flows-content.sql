-- Check what flow snippets exist for phase 'issue'
-- This will show us what kinds are available
SELECT
  flow_node,
  kind,
  LEFT(content, 60) as content_preview,
  weight,
  steward,
  status
FROM v3_vector.flows
WHERE phase = 'issue'
  AND status = 'approved'
ORDER BY kind, weight DESC NULLS LAST;
