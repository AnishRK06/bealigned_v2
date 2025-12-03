-- Add post_tour_landing_route to alignment_codes and profiles
-- This controls where users land after completing the app tour based on their alignment code

-- Add column to alignment_codes table
ALTER TABLE alignment_codes
ADD COLUMN post_tour_landing_route TEXT DEFAULT 'chat'
CHECK (post_tour_landing_route IN ('dashboard', 'chat'));

-- Add column to profiles table
ALTER TABLE profiles
ADD COLUMN post_tour_landing_route TEXT DEFAULT 'chat'
CHECK (post_tour_landing_route IN ('dashboard', 'chat'));

-- Update existing VIP code to land on dashboard
UPDATE alignment_codes
SET post_tour_landing_route = 'dashboard'
WHERE code = 'VIP';

-- Set all existing codes to default to chat (explicit)
UPDATE alignment_codes
SET post_tour_landing_route = 'chat'
WHERE post_tour_landing_route IS NULL;

-- Add comments
COMMENT ON COLUMN alignment_codes.post_tour_landing_route IS
'Controls where users land after completing the app tour: "dashboard" or "chat". Copied to user profile when code is used.';

COMMENT ON COLUMN profiles.post_tour_landing_route IS
'Controls where this user lands after completing the app tour: "dashboard" or "chat". Inherited from their alignment code.';
