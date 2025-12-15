-- =====================================================
-- Make Coparenting Situation Column Nullable
-- =====================================================
--
-- Purpose: Remove NOT NULL constraint from coparenting_situation
--
-- Context: This field is not being collected in the Free First Why form UI.
-- The form collects coparenting_arrangement instead, which is a different concept.
-- Making this nullable allows the form to submit without requiring this data.
--
-- Changes:
-- 1. Drop NOT NULL constraint on coparenting_situation

-- Make coparenting_situation nullable
ALTER TABLE coaching_session_requests
ALTER COLUMN coparenting_situation DROP NOT NULL;

-- Update comment to reflect it's optional
COMMENT ON COLUMN coaching_session_requests.coparenting_situation IS 'Coparenting situation: divorced, never_married, or remarried. Optional field.';
