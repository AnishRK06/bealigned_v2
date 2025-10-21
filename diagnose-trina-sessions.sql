-- Diagnostic queries to find Trina's sessions
-- Run these in Supabase SQL Editor

-- 1. Find Trina's actual user ID from profiles
SELECT id, email, first_name, last_name, user_type
FROM profiles
WHERE email LIKE '%trina%'
   OR first_name ILIKE '%Trina%'
   OR last_name ILIKE '%Trina%';

-- 2. Check what we think is Trina's ID
SELECT id, email, first_name, last_name
FROM profiles
WHERE id = 'ee273858-2966-44fd-b8fc-d071722e4239';

-- 3. Get all distinct owner_ids with session counts
SELECT
  p.email,
  p.first_name,
  p.last_name,
  rs.owner_id,
  COUNT(*) as session_count
FROM reflection_sessions rs
LEFT JOIN profiles p ON p.id = rs.owner_id
GROUP BY rs.owner_id, p.email, p.first_name, p.last_name
ORDER BY session_count DESC;

-- 4. Find ANY sessions that might be Trina's by checking profiles join
SELECT
  rs.id,
  rs.owner_id,
  rs.created_at,
  rs.status,
  rs.title,
  p.email,
  p.first_name,
  p.last_name
FROM reflection_sessions rs
JOIN profiles p ON p.id = rs.owner_id
WHERE p.email LIKE '%trina%'
   OR p.first_name ILIKE '%Trina%'
   OR p.last_name ILIKE '%Trina%'
ORDER BY rs.created_at DESC
LIMIT 20;

-- 5. Check if there's any owner_id similar to what we expect
SELECT id, owner_id, created_at, status
FROM reflection_sessions
WHERE owner_id::text LIKE '%ee273858%'
   OR owner_id::text LIKE '%2966%'
   OR owner_id::text LIKE '%b8fc%'
LIMIT 10;
