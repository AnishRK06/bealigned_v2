-- Direct SQL query to examine v3_vector.flows structure and data
-- Run this in Supabase SQL editor

-- 1. Check table structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'v3_vector' AND table_name = 'flows'
ORDER BY ordinal_position;

-- 2. Count rows by phase and kind
SELECT phase, kind, COUNT(*) as count
FROM v3_vector.flows
GROUP BY phase, kind
ORDER BY phase, kind;

-- 3. Sample rows from each phase
SELECT phase, kind, flow_node, content, status, weight
FROM v3_vector.flows
WHERE status = 'approved'
ORDER BY phase, kind, weight DESC
LIMIT 20;

-- 4. Check if we have Phase 1 content
SELECT phase, kind, flow_node, content
FROM v3_vector.flows
WHERE phase = 'issue'
  AND status = 'approved'
ORDER BY kind, weight DESC;
