SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'v3_vector' AND table_name = 'flows'
ORDER BY ordinal_position;
