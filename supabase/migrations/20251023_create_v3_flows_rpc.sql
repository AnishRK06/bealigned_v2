-- =====================================================
-- Create RPC Function for v3_vector.flows Access
-- =====================================================
-- Purpose: Enable Supabase client to query v3_vector.flows table
--          via RPC since PostgREST .from() doesn't support schema-qualified names
-- Issue: chat-v3 was calling .from('v3_vector.flows') which fails
-- Fix: Use .rpc('get_v3_flows', {p_phase, p_status}) instead

CREATE OR REPLACE FUNCTION get_v3_flows(
  p_phase TEXT,
  p_status TEXT DEFAULT 'approved'
)
RETURNS TABLE (
  id UUID,
  flow_node TEXT,
  content TEXT,
  phase TEXT,
  kind TEXT,
  weight NUMERIC,
  vars TEXT[],
  tags TEXT[],
  steward TEXT,
  status TEXT,
  embedding vector(1536),
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER  -- Run with creator's permissions to access v3_vector schema
AS $$
BEGIN
  RETURN QUERY
  SELECT
    f.id,
    f.flow_node,
    f.content,
    f.phase,
    f.kind,
    f.weight,
    f.vars,
    f.tags,
    f.steward,
    f.status,
    f.embedding,
    f.created_at,
    f.updated_at
  FROM v3_vector.flows f
  WHERE f.phase = p_phase
    AND f.status = p_status
  ORDER BY COALESCE(f.weight, 0) DESC, f.created_at DESC;
END;
$$;

-- Grant execute permissions to all runtime roles
GRANT EXECUTE ON FUNCTION get_v3_flows(TEXT, TEXT) TO anon, authenticated, service_role;

-- Add helpful comment
COMMENT ON FUNCTION get_v3_flows IS 'Query v3_vector.flows table across schema boundary. Used by chat-v3 edge function for data-driven response composition.';

-- Verification: Test the function returns data
DO $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM get_v3_flows('issue', 'approved');
  RAISE NOTICE 'get_v3_flows test: % rows for phase=issue, status=approved', v_count;

  IF v_count = 0 THEN
    RAISE WARNING 'No flows found for phase=issue. Check if seed data has been applied.';
  END IF;
END $$;
