-- Check existing Phase 1 bridge snippets
SELECT id, phase, kind, content, tags, steward, approved
FROM v3_vector.flows
WHERE phase = 'issue' AND kind = 'bridge'
ORDER BY created_at DESC
LIMIT 10;
