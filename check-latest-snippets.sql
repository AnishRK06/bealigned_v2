-- Check the actual content of the snippets that were used in latest test
SELECT
  id,
  flow_node,
  kind,
  content,
  steward
FROM v3_vector.flows
WHERE id IN (
  'a66eeefc-1811-4a81-bf6d-86629dd65b9e',  -- ack
  '93ab5a71-0a2f-4b32-9af5-b20b329f8865'   -- prompt
);
