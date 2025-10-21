-- Check what phase labels are in the database
SELECT
  phase,
  phase_label,
  phase_emoji
FROM flow_config
ORDER BY
  CASE phase
    WHEN 'issue' THEN 1
    WHEN 'feelings' THEN 2
    WHEN 'why' THEN 3
    WHEN 'perspective' THEN 4
    WHEN 'shoes' THEN 4
    WHEN 'child' THEN 5
    WHEN 'options' THEN 5
    WHEN 'choose' THEN 6
    WHEN 'message' THEN 7
  END;
