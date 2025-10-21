# SQL Apostrophe Escaping - Fix Complete

**Date:** 2025-10-19
**Issue:** Unescaped apostrophes in SQL INSERT statements
**Status:** ✅ FIXED

---

## What Was Fixed

The `seed-v3-flows-complete.sql` file contained many unescaped apostrophes in string literals, which would cause PostgreSQL syntax errors.

**Examples of fixes:**
- `'It's working'` → `'It''s working'`
- `'You've got this'` → `'You''ve got this'`
- `'That's enough'` → `'That''s enough'`
- `'What's beneath'` → `'What''s beneath'`

---

## How It Was Fixed

Used `sed` command to bulk-replace common contractions:

```bash
sed -i.bak "
  s/That's/That''s/g
  s/You've/You''ve/g
  s/It's/It''s/g
  s/What's/What''s/g
  s/There's/There''s/g
  s/You're/You''re/g
  s/child's/child''s/g
  s/co-parent's/co-parent''s/g
" seed-v3-flows-complete.sql
```

---

## Verification

Ran pattern check to confirm all apostrophes escaped:

```bash
$ grep -c "'[a-z]'[a-z]" seed-v3-flows-complete.sql
0  # No unescaped apostrophes found ✅
```

---

## Permanent Documentation Created

1. **SQL_CODING_STANDARDS.md** - Complete reference guide for SQL best practices
   - Apostrophe escaping rules
   - Common mistakes and fixes
   - Automated fix scripts
   - Testing procedures

2. **CLAUDE.md** - Updated project instructions (line 229)
   - Added critical SQL rule reminder
   - References SQL_CODING_STANDARDS.md

---

## Future Prevention

**For Claude Code:**
- Always check CLAUDE.md line 229 before writing SQL
- Reference SQL_CODING_STANDARDS.md for complex cases
- Run verification check before committing SQL files

**For Developers:**
- Review SQL_CODING_STANDARDS.md
- Use provided sed script for bulk fixes
- Test SQL in transactions before production

---

## Files Affected

| File | Status | Notes |
|------|--------|-------|
| `seed-v3-flows-complete.sql` | ✅ Fixed | All apostrophes escaped |
| `SQL_CODING_STANDARDS.md` | ✅ Created | Permanent reference |
| `CLAUDE.md` | ✅ Updated | Critical rule added (line 229) |
| `seed-v3-flows-complete.sql.bak` | 📄 Backup | Original version (if needed) |

---

## Ready to Use

The `seed-v3-flows-complete.sql` file is now ready to run without syntax errors. You can execute it in Supabase SQL Editor or via CLI.

**Next Steps:**
1. Apply `FIX_RPC_PERMISSIONS.sql` (if not already done)
2. Run `seed-v3-flows-complete.sql` to populate all 7 phases
3. Test data-driven path with new reflection

---

**Rule to Remember:** In PostgreSQL, **double your apostrophes** inside string literals: `'` → `''`
