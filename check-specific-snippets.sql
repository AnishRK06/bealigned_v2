-- Check the actual content of the snippets that were used
SELECT
  id,
  flow_node,
  kind,
  content,
  steward
FROM v3_vector.flows
WHERE id IN (
  '895f0d49-f408-401f-aed7-9bc7f8999357',  -- ack
  'f723ca78-82a4-4d66-bedf-e655e0bf139d'   -- prompt
);
