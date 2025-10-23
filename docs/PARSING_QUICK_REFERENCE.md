# Sample Reflection Parsing - Quick Reference

## 🚀 Quick Start (5 Steps)

```bash
# 1. Create reflection record
INSERT INTO sample_reflections (...) VALUES (...) RETURNING id;
# Copy the returned UUID

# 2. Create SQL file with all turns
# See: docs/examples/sample_reflection_parsing_example.sql

# 3. Insert all turns
psql -h db.oohrdabehxzzwdmpmcfv.supabase.co -p 5432 -d postgres -U postgres \
  -f your_turns.sql

# 4. Insert phase metadata
INSERT INTO sample_reflection_phases (...) VALUES (...);

# 5. Validate
SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = 'YOUR_UUID';
```

---

## 📋 Essential SQL Snippets

### Create Reflection Session

```sql
INSERT INTO sample_reflections (
  title, created_at, completed_at, current_phase, active,
  phase_path, tags, engine_version
) VALUES (
  'Your Title Here',
  NOW(),
  NOW() + INTERVAL '20 minutes',
  7,
  false,
  ARRAY['1','2','3','4','5','6','7'],
  ARRAY['tag1','tag2'],
  'BeAligned Beta Lite GPT'
) RETURNING id;
```

### Insert User Turn

```sql
INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  'UUID_HERE', 1, 1, 'user',
  'Don''t forget to escape apostrophes!',
  NOW(), 'system'
);
```

### Insert Assistant Turn (with Phase Transition)

```sql
INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content,
  created_at, source, model, advance_decision, advance_reason
) VALUES (
  'UUID_HERE', 1, 2, 'assistant',
  'Response content here...',
  NOW(), 'openai', 'gpt-4o',
  true, 'User named situation clearly'
);
```

### Insert Phase Metadata (All 7 Phases)

```sql
INSERT INTO sample_reflection_phases (
  reflection_id, phase_number, phase_name,
  started_at, ended_at, turn_count, entry_reason, exit_reason
) VALUES
  ('UUID', 1, 'LET''S NAME IT', ts1, ts2, 2, 'Session start', 'User named situation'),
  ('UUID', 2, 'WHAT''S BENEATH THAT?', ts2, ts3, 2, 'From Phase 1', 'User ID''d feelings'),
  ('UUID', 3, 'YOUR WHY', ts3, ts4, 2, 'From Phase 2', 'User found why'),
  ('UUID', 4, 'STEP INTO YOUR CO-PARENT''S SHOES', ts4, ts5, 2, 'From Phase 3', 'User tried empathy'),
  ('UUID', 5, 'SEE THROUGH YOUR CHILD''S EYES', ts5, ts6, 2, 'From Phase 4', 'User saw child view'),
  ('UUID', 6, 'EXPLORE ALIGNED OPTIONS', ts6, ts7, 2, 'From Phase 5', 'User chose option'),
  ('UUID', 7, 'CO-AUTHOR THE MESSAGE', ts7, ts8, 2, 'User wanted message', 'User accepted');
```

### Insert Phase 7 Message

```sql
INSERT INTO sample_reflection_message_builds (
  reflection_id, phase_number, created_at, draft_stage,
  combined_draft, template_used, final_sentiment, is_final
) VALUES (
  'UUID', 7, NOW(), 1,
  'Hi [Co-parent''s name]...',
  'CLEAR framework', 'Calm, respectful', true
);
```

---

## ⚠️ Common Gotchas

| Issue | Problem | Solution |
|-------|---------|----------|
| **SQL Error** | Unescaped apostrophe | Change `It's` → `It''s` |
| **Wrong Count** | Phase turn count mismatch | Count turns per phase before inserting metadata |
| **Missing UUID** | Forgot to replace REFLECTION_ID | Always use UUID from step 1 |
| **Lost Emojis** | Emojis disappeared | They should work - check encoding |
| **Bad Timestamps** | Illogical time sequence | Each turn should be after previous |

---

## ✅ Validation Checklist

Quick checks after parsing:

```sql
-- 1. Total turn count
SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = 'UUID';

-- 2. Phase count
SELECT COUNT(*) FROM sample_reflection_phases WHERE reflection_id = 'UUID';

-- 3. Turn distribution
SELECT phase_number, COUNT(*) FROM sample_reflection_turns
WHERE reflection_id = 'UUID' GROUP BY phase_number ORDER BY phase_number;

-- 4. Phase transitions
SELECT COUNT(*) FROM sample_reflection_turns
WHERE reflection_id = 'UUID' AND advance_decision = true;
-- Should be 6 (one per transition between phases 1-7)

-- 5. Full reconstruction
SELECT turn_index, phase_number, role, LEFT(content, 50)
FROM sample_reflection_turns WHERE reflection_id = 'UUID'
ORDER BY turn_index;
```

---

## 🎯 Phase Names Reference

| # | Phase Name |
|---|------------|
| 1 | LET'S NAME IT |
| 2 | WHAT'S BENEATH THAT? |
| 3 | YOUR WHY |
| 4 | STEP INTO YOUR CO-PARENT'S SHOES |
| 5 | SEE THROUGH YOUR CHILD'S EYES |
| 6 | EXPLORE ALIGNED OPTIONS |
| 7 | CO-AUTHOR THE MESSAGE |

---

## 🏷️ Common Tags

**Topics:**
- safety, education, schedule, communication, discipline, decisions, finances, holidays, medical, activities

**Patterns:**
- respect, collaboration, boundaries, conflict, flexibility, consistency

**Outcomes:**
- full_session, incomplete, breakthrough, resistance, message_created

**Emotions:**
- fear, anger, hurt, overwhelmed, disrespected, excluded, powerless

---

## 🔧 Database Connection

```bash
# Interactive session
PGPASSWORD=<password> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
  -p 5432 -d postgres -U postgres

# Execute SQL file
PGPASSWORD=<password> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
  -p 5432 -d postgres -U postgres -f your_file.sql

# Single query
PGPASSWORD=<password> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
  -p 5432 -d postgres -U postgres -c "SELECT COUNT(*) FROM sample_reflections;"
```

Password is in `.env` file as `SUPABASE_DB_PASSWORD`

---

## 📚 Full Documentation

- **Complete Guide:** `/docs/SAMPLE_REFLECTION_PARSING_GUIDE.md`
- **Example SQL:** `/docs/examples/sample_reflection_parsing_example.sql`
- **Schema Docs:** `/docs/DATABASE_SCHEMA.md` (if exists)

---

**Last Updated:** October 22, 2025
