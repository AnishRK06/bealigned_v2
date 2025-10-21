/**
 * Coaching Feedback Review Pipeline
 *
 * Adds review workflow metadata to v3_vector.exemplars table to support:
 * - Approval/rejection workflow
 * - Tracking who reviewed and when
 * - Admin review UI filtering
 */

-- Add review metadata columns to exemplars table
ALTER TABLE v3_vector.exemplars
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Add index for faster draft filtering
CREATE INDEX IF NOT EXISTS idx_exemplars_status_draft
  ON v3_vector.exemplars(status)
  WHERE status = 'draft';

-- Add index for approved coaching items (used in retrieval)
CREATE INDEX IF NOT EXISTS idx_exemplars_approved_coaching
  ON v3_vector.exemplars(status, tags)
  WHERE status = 'approved' AND 'coaching' = ANY(tags);

-- Helper view for admin review UI - shows only draft coaching feedback
CREATE OR REPLACE VIEW admin_coaching_drafts AS
SELECT
  id,
  phase,
  why,
  input_snippet,
  response_snippet,
  tags,
  steward,
  status,
  version_tag,
  created_at,
  source_ref
FROM v3_vector.exemplars
WHERE status = 'draft'
  AND 'coaching' = ANY(tags)
ORDER BY created_at DESC;

-- Helper view for approved coaching items with metadata
CREATE OR REPLACE VIEW admin_coaching_approved AS
SELECT
  id,
  phase,
  why,
  input_snippet,
  response_snippet,
  tags,
  steward,
  status,
  version_tag,
  reviewed_by,
  reviewed_at,
  created_at,
  source_ref
FROM v3_vector.exemplars
WHERE status = 'approved'
  AND 'coaching' = ANY(tags)
ORDER BY reviewed_at DESC NULLS LAST;

-- Comment the columns for documentation
COMMENT ON COLUMN v3_vector.exemplars.reviewed_by IS 'Admin user who approved/rejected this exemplar';
COMMENT ON COLUMN v3_vector.exemplars.reviewed_at IS 'Timestamp when this exemplar was reviewed';
COMMENT ON VIEW admin_coaching_drafts IS 'Draft coaching feedback pending review';
COMMENT ON VIEW admin_coaching_approved IS 'Approved coaching feedback with review metadata';
