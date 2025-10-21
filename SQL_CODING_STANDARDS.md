# SQL Coding Standards for BeAligned Project

**Date:** 2025-10-19
**Purpose:** Permanent reference for SQL script best practices

---

## Critical Rule: Apostrophe Escaping in PostgreSQL

### The Problem
Single quotes (`'`) are used to delimit strings in SQL. When a string contains an apostrophe (like `"it's"` or `"you've"`), the apostrophe must be escaped or the query will fail with a syntax error.

### The Solution
In PostgreSQL, escape apostrophes by **doubling them** (`''`):

```sql
-- ❌ WRONG (syntax error)
INSERT INTO table (content) VALUES ('It's working');

-- ✅ CORRECT
INSERT INTO table (content) VALUES ('It''s working');
```

### Common Cases in BeAligned Content

| Wrong | Correct |
|-------|---------|
| `'That's'` | `'That''s'` |
| `'You've'` | `'You''ve'` |
| `'It's'` | `'It''s'` |
| `'What's'` | `'What''s'` |
| `'There's'` | `'There''s'` |
| `'You're'` | `'You''re'` |
| `'I'm'` | `'I''m'` |
| `'Don't'` | `'Don''t'` |
| `'Can't'` | `'Can''t'` |
| `'Hasn't'` | `'Hasn''t'` |
| `'Wouldn't'` | `'Wouldn''t'` |
| `'child's'` | `'child''s'` |
| `'co-parent's'` | `'co-parent''s'` |

### Bulk Fix with sed (macOS/Linux)

If you've written a SQL file with unescaped apostrophes:

```bash
# Fix common contractions in place
sed -i.bak "s/That's/That''s/g; s/You've/You''ve/g; s/It's/It''s/g; s/What's/What''s/g; s/You're/You''re/g; s/I'm/I''m/g" yourfile.sql
```

---

## Alternative: Dollar-Quoted Strings (PostgreSQL 8+)

For complex strings with many apostrophes, use dollar-quoting:

```sql
-- Using $$ delimiters (no escaping needed)
INSERT INTO table (content) VALUES ($$It's working! You've got this.$$);

-- Using custom tags for nesting
INSERT INTO table (content) VALUES ($quote$It's working! You've got this.$quote$);
```

**When to use:**
- Long text with many apostrophes
- Multi-line strings
- Strings containing both single and double quotes

**When NOT to use:**
- Short, simple strings (use double apostrophes)
- When consistency with existing code matters

---

## BeAligned-Specific Guidelines

### 1. Content Field Escaping

All `content` fields in v3_vector.flows use natural language with contractions:

```sql
-- ✅ GOOD - Properly escaped
('p1_ack', 'You''ve taken the first step by naming this.', 'issue', 'ack', ...),
('p2_contain', 'That''s enough for now. You''ve uncovered what needed light.', 'feelings', 'contain', ...),

-- ❌ BAD - Will cause syntax error
('p1_ack', 'You've taken the first step by naming this.', 'issue', 'ack', ...),
```

### 2. Variable Placeholders

Some snippets use placeholders with apostrophes:

```sql
-- ✅ CORRECT
('p6_recap', 'Your child''s need: {child_why}.', 'choose', 'why_recap', ...),
('p3_bridge', 'What about your co-parent''s why?', 'why', 'bridge', ...),
```

### 3. Testing Before Execution

**Always test SQL scripts in a safe environment first:**

```sql
-- Wrap in transaction for safety
BEGIN;

-- Your INSERT statements here
INSERT INTO v3_vector.flows (...) VALUES (...);

-- Check results
SELECT COUNT(*) FROM v3_vector.flows WHERE phase = 'issue';

-- If correct, commit. If not, rollback.
COMMIT;
-- ROLLBACK;
```

---

## Verification Checklist

Before running any SQL INSERT script:

- [ ] Search for `'[a-z]'[a-z]` pattern (apostrophe between letters)
- [ ] Run: `grep -n "'[a-z]'" yourfile.sql` to find unescaped apostrophes
- [ ] Test in transaction (BEGIN...COMMIT/ROLLBACK)
- [ ] Verify row count after insertion

---

## Common Errors and Solutions

### Error: `unterminated quoted string`

**Cause:** Unescaped apostrophe

```sql
-- ❌ Error at "s working"
INSERT INTO flows (content) VALUES ('It's working');
                                        ^ unterminated string
```

**Fix:**
```sql
-- ✅ Escape the apostrophe
INSERT INTO flows (content) VALUES ('It''s working');
```

### Error: `syntax error at or near "..."`

**Cause:** Apostrophe broke string parsing

```sql
-- ❌ Postgres sees: 'You' as string, then ve as unknown identifier
VALUES ('You've got this')
```

**Fix:**
```sql
-- ✅ Properly escaped
VALUES ('You''ve got this')
```

---

## Automated Fix Script

Save this as `fix-apostrophes.sh`:

```bash
#!/bin/bash
# Fix common apostrophes in SQL files

if [ -z "$1" ]; then
  echo "Usage: ./fix-apostrophes.sh <sql-file>"
  exit 1
fi

# Create backup
cp "$1" "$1.bak"

# Fix contractions
sed -i '' "
  s/That's/That''s/g
  s/You've/You''ve/g
  s/It's/It''s/g
  s/What's/What''s/g
  s/There's/There''s/g
  s/You're/You''re/g
  s/I'm/I''m/g
  s/Don't/Don''t/g
  s/Can't/Can''t/g
  s/child's/child''s/g
  s/co-parent's/co-parent''s/g
" "$1"

echo "✅ Fixed apostrophes in $1 (backup: $1.bak)"
```

Usage:
```bash
chmod +x fix-apostrophes.sh
./fix-apostrophes.sh seed-v3-flows-complete.sql
```

---

## Summary

**Rule of thumb:** In PostgreSQL SQL strings, always double your apostrophes.

- `'` inside a string → `''`
- BeAligned content is full of contractions → always check before running
- Use sed/script for bulk fixes
- Test in transactions before committing

**Remember:** This applies to:
- INSERT statements
- UPDATE statements
- Comments with apostrophes (if using string literals)
- Any other string literal in PostgreSQL

---

**Last Updated:** 2025-10-19
**Maintainer:** Claude Code / Robert Mann
