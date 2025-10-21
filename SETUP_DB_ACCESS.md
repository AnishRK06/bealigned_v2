# 🚨 DIRECT DATABASE ACCESS - CRITICAL SETUP GUIDE 🚨

## ⚠️ IMPORTANT: USE DIRECT CONNECTION, NOT POOLER

**DO NOT USE the Transaction Pooler connection** - it requires tenant-specific authentication that's complex to configure for CLI access.

**ALWAYS USE the Direct Connection** (port 5432) for CLI operations.

## Working Connection String Format

```bash
PGPASSWORD="<your-password>" psql "host=db.oohrdabehxzzwdmpmcfv.supabase.co port=5432 dbname=postgres user=postgres"
```

**Key Points:**
- ✅ Port: **5432** (direct connection)
- ✅ Format: Key-value format with `host=`, `port=`, `dbname=`, `user=`
- ✅ Password: Use `PGPASSWORD` environment variable
- ❌ Port: **6543** (pooler - will fail with "Tenant or user not found")
- ❌ Format: URI format like `postgresql://user:pass@host:port/db`

## Steps to Get Database Password

1. Go to: https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/settings/database

2. Look for **"Connection string"** section

3. Under **"URI"** or **"Connection pooling"**, you'll see something like:
   ```
   postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-us-west-1.pooler.supabase.com:6543/postgres
   ```

4. Copy the password from the connection string (the part after `:` and before `@`)

5. Update `.env` file:
   ```bash
   SUPABASE_DB_PASSWORD=<the-password-you-copied>
   ```

## Alternative: Reset Database Password

If you can't find the password:

1. Go to: https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/settings/database
2. Click "Reset database password"
3. Copy the new password shown
4. Update `.env` with the new password

## Test Connection

Once you have the correct password in `.env`, run:

```bash
PGPASSWORD=$(grep SUPABASE_DB_PASSWORD .env | cut -d'=' -f2) psql \
  "host=db.oohrdabehxzzwdmpmcfv.supabase.co port=5432 dbname=postgres user=postgres" \
  -c "SELECT 1 as test;"
```

If successful, you should see:
```
 test
------
    1
(1 row)
```

## Execute SQL File

Once connection works, run:

```bash
PGPASSWORD=$(grep SUPABASE_DB_PASSWORD .env | cut -d'=' -f2) psql \
  "host=db.oohrdabehxzzwdmpmcfv.supabase.co port=5432 dbname=postgres user=postgres" \
  -f YOUR_SQL_FILE.sql
```

## For Future SQL Execution

Create an alias in your shell profile (`~/.zshrc` or `~/.bashrc`):

```bash
alias supabase-sql='PGPASSWORD=$(grep SUPABASE_DB_PASSWORD /Users/robertmann/Projects/bealigned_v2/.env | cut -d= -f2) psql "host=db.oohrdabehxzzwdmpmcfv.supabase.co port=5432 dbname=postgres user=postgres"'
```

Then you can run:
```bash
supabase-sql -f myfile.sql
supabase-sql -c "SELECT * FROM profiles LIMIT 5;"
```

## 🔥 Common Mistakes to Avoid

1. **Using port 6543** - This is the pooler, which requires tenant authentication. Always use **port 5432**.

2. **Using URI format** - The format `postgresql://user:pass@host:port/db` doesn't work reliably. Use key-value format.

3. **Wrong PostgreSQL array syntax in SQL** - Use `ARRAY['val1','val2']` NOT `'["val1","val2"]'` for text[] columns.

4. **Forgetting flow_node column** - All rows in `v3_vector.flows` require a `flow_node` value (it's NOT NULL).

## PostgreSQL Array Syntax Reference

The `v3_vector.flows` table uses `text[]` (PostgreSQL array) for the `tags` column.

**✅ Correct Syntax:**
```sql
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'p1_contain', ARRAY['issue','p1_contain','phase_1'], 'approved', 'Content here');
```

**❌ Wrong Syntax (will fail):**
```sql
-- This is JSON array syntax, NOT PostgreSQL array syntax
('issue', 'prompt', 'p1_contain', '["issue","p1_contain","phase_1"]', 'approved', 'Content');
```

**Python Script to Convert JSON Arrays to PostgreSQL Arrays:**
```python
import re
import sys

with open(sys.argv[1], 'r') as f:
    content = f.read()

def replace_json_array(match):
    json_str = match.group(1)
    values = re.findall(r'"([^"]+)"', json_str)
    return "ARRAY['" + "','".join(values) + "']"

content = re.sub(r"'(\[\"[^\]]+\"\])'", replace_json_array, content)
print(content)
```

Usage: `python convert_arrays.py input.sql > output.sql`
