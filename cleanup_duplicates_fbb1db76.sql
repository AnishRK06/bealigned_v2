-- Clean up duplicate messages in session fbb1db76-443a-4a85-90ba-af53b622b480
-- This removes the second occurrence of messages that were duplicated due to the race condition bug
-- Run this in the Supabase SQL Editor: https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/sql

-- First, let's count how many duplicates we'll delete
WITH duplicates AS (
  SELECT
    id,
    content,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY content, DATE_TRUNC('second', created_at)
      ORDER BY created_at
    ) as rn
  FROM reflection_messages
  WHERE session_id = 'fbb1db76-443a-4a85-90ba-af53b622b480'
)
SELECT
  COUNT(*) as total_duplicates_to_delete,
  'This will keep the first occurrence and delete later duplicates' as note
FROM duplicates
WHERE rn > 1;

-- Uncomment the query below to actually delete the duplicates
-- (Remove the /* and */ lines)

/*
WITH duplicates AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY content, DATE_TRUNC('second', created_at)
      ORDER BY created_at
    ) as rn
  FROM reflection_messages
  WHERE session_id = 'fbb1db76-443a-4a85-90ba-af53b622b480'
)
DELETE FROM reflection_messages
WHERE id IN (
  SELECT id FROM duplicates WHERE rn > 1
)
RETURNING id, content, created_at;
*/
