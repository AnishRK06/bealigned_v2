# Apply v3_flows RPC Fix

## Quick Apply (Supabase Dashboard)

1. **Go to Supabase Dashboard** → SQL Editor
2. **Copy and paste this SQL:**

```sql
-- Create RPC Function for v3_vector.flows Access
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
) LANGUAGE plpgsql STABLE AS $$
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

-- Test the function
SELECT * FROM get_v3_flows('issue', 'approved') LIMIT 5;
```

3. **Click "Run"**
4. **Verify** you see ~10 rows returned with phase='issue'

## Then Deploy chat-v3

```bash
npx supabase functions deploy chat-v3
```

## Verification

After deployment, start a new v3 reflection and check logs for:
- `📚 Retrieved N approved flows for phase issue` (N should be ~10, not 0)
- Response should use BeAligned tone: "You showed up. That matters."
- NO "⚠️ Fallback to AI generation" message

---

## Alternative: CLI Apply (if migrations work)

If you want to apply via CLI later:

```bash
# This will work once other migration issues are resolved
npx supabase db push
```

The migration file already exists at:
`supabase/migrations/20251023_create_v3_flows_rpc.sql`
