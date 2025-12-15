-- =====================================================
-- Add Coparenting Arrangement Column
-- =====================================================
--
-- Purpose: Add coparenting_arrangement field to coaching_session_requests
--
-- Context: This field tracks a different concept than coparenting_situation:
--   - coparenting_situation: divorced, never_married, remarried
--   - coparenting_arrangement: two_households, transitions_new, long_term, blended_family, other
--
-- Changes:
-- 1. Add coparenting_arrangement column as TEXT (nullable/optional)
-- 2. Add CHECK constraint for valid values

-- Add coparenting_arrangement column
ALTER TABLE coaching_session_requests
ADD COLUMN IF NOT EXISTS coparenting_arrangement TEXT;

-- Add CHECK constraint for valid values
ALTER TABLE coaching_session_requests
ADD CONSTRAINT coaching_session_requests_coparenting_arrangement_check
CHECK (
  coparenting_arrangement IS NULL OR
  coparenting_arrangement IN ('two_households', 'transitions_new', 'long_term', 'blended_family', 'other')
);

-- Add comment
COMMENT ON COLUMN coaching_session_requests.coparenting_arrangement IS 'Type of coparenting arrangement: two_households (managing two separate households), transitions_new (new to transitions), long_term (long-term coparenting), blended_family, or other';
