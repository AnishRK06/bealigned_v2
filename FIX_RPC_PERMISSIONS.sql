-- Fix RPC Permissions Issue
--
-- PROBLEM: RPC function executes with caller's permissions (service_role)
-- which doesn't have access to v3_vector schema
--
-- SOLUTION: Add SECURITY DEFINER so function runs with creator's permissions

-- Drop and recreate with SECURITY DEFINER
DROP FUNCTION IF EXISTS get_v3_flows(TEXT, TEXT);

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
SECURITY DEFINER  -- ← THIS IS THE CRITICAL FIX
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_v3_flows(TEXT, TEXT) TO anon, authenticated, service_role;

-- Add helpful comment
COMMENT ON FUNCTION get_v3_flows IS 'Query v3_vector.flows table across schema boundary with SECURITY DEFINER. Used by chat-v3 edge function for data-driven response composition.';

-- Test the function
SELECT * FROM get_v3_flows('issue', 'approved') LIMIT 5;
