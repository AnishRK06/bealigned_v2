-- Verify complete current coverage after seeding

-- 1. Full breakdown by phase and kind
SELECT
  phase,
  kind,
  COUNT(*) as count,
  STRING_AGG(flow_node, ', ' ORDER BY weight DESC NULLS LAST) as snippets
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase, kind
ORDER BY phase, kind;

-- 2. Total per phase
SELECT
  phase,
  COUNT(*) as total_snippets,
  COUNT(DISTINCT kind) as unique_kinds
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase
ORDER BY phase;

-- 3. Check Phase 1 specifically (should have the most)
SELECT
  kind,
  COUNT(*) as count
FROM v3_vector.flows
WHERE phase = 'issue' AND status = 'approved'
GROUP BY kind;

-- 4. Sample some Phase 1 prompts to verify they loaded
SELECT
  flow_node,
  LEFT(content, 80) as content_preview,
  kind,
  weight
FROM v3_vector.flows
WHERE phase = 'issue' AND kind = 'prompt' AND status = 'approved'
ORDER BY weight DESC;
