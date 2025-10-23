# BeAligned v2 - Documentation

## Overview

This directory contains documentation for the BeAligned v2 project, including guides for parsing GPT reflections, database schema references, and development workflows.

---

## 📚 Documentation Index

### Sample Reflection Parsing

**Primary Guide:**
- **[SAMPLE_REFLECTION_PARSING_GUIDE.md](./SAMPLE_REFLECTION_PARSING_GUIDE.md)** - Comprehensive guide for parsing BeAligned GPT reflections into the database infrastructure. Includes:
  - Database schema overview
  - Step-by-step parsing workflow
  - SQL patterns and templates
  - Common scenarios (incomplete sessions, non-linear flow, etc.)
  - Validation queries and quality checks
  - Troubleshooting guide
  - Best practices

**Quick Reference:**
- **[PARSING_QUICK_REFERENCE.md](./PARSING_QUICK_REFERENCE.md)** - Cheat sheet for quick parsing tasks. Includes:
  - 5-step quick start
  - Essential SQL snippets
  - Common gotchas and solutions
  - Validation checklist
  - Phase names reference
  - Tag library

**Examples:**
- **[examples/sample_reflection_parsing_example.sql](./examples/sample_reflection_parsing_example.sql)** - Fully commented example parsing session demonstrating:
  - Complete 7-phase reflection
  - All turn types (user/assistant)
  - Phase transitions with reasoning
  - Phase 7 message co-authoring
  - Validation queries

---

## 🛠️ Tools & Scripts

### Validation
- **[/scripts/validate_parsed_reflection.sql](../scripts/validate_parsed_reflection.sql)** - Automated validation script that checks:
  - Turn count accuracy
  - Phase metadata integrity
  - Timestamp sequence logic
  - Content integrity
  - Phase transition documentation
  - Conversation reconstruction

---

## 🗄️ Database Infrastructure

### Core Tables

| Table | Purpose | Documentation |
|-------|---------|---------------|
| `sample_reflections` | Session metadata | See parsing guide §1 |
| `sample_reflection_phases` | Phase-level tracking | See parsing guide §2 |
| `sample_reflection_turns` | Conversation turns | See parsing guide §3 |
| `sample_reflection_message_builds` | Phase 7 messages | See parsing guide §6 |
| `sample_reflection_creative_sets` | Phase 6 options | See parsing guide §5 |
| `sample_reflection_branches` | Non-linear flow | See parsing guide §4 |

### Supporting Infrastructure
- **View:** `sample_reflection_costs` - Aggregates token/cost metrics
- **Trigger:** `log_reflection_turn_metrics()` - Auto-calculates totals
- **Enums:** `turn_role`, `turn_source`

### Migration
- **File:** `/supabase/migrations/20251022015611_sample_reflection_storage.sql`
- **Created:** October 22, 2025
- **Status:** Applied and validated

---

## 🎯 Quick Start

### Parse Your First Reflection

1. **Read the quick reference:**
   ```bash
   cat docs/PARSING_QUICK_REFERENCE.md
   ```

2. **Review the example:**
   ```bash
   cat docs/examples/sample_reflection_parsing_example.sql
   ```

3. **Create your parsing SQL file:**
   - Copy the example as a template
   - Replace content with your reflection data
   - Ensure apostrophes are escaped (doubled)

4. **Execute the parsing:**
   ```bash
   PGPASSWORD=<password> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
     -p 5432 -d postgres -U postgres -f your_reflection.sql
   ```

5. **Validate the results:**
   ```bash
   # Edit validate_parsed_reflection.sql to use your UUID
   psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
     -p 5432 -d postgres -U postgres -f scripts/validate_parsed_reflection.sql
   ```

---

## 📊 Current Database Status

### Stored Reflections

As of October 22, 2025:

| Reflection | Phases | Turns | Duration | Engine |
|------------|--------|-------|----------|--------|
| Co-Parent Safety Concern - Drinking & Driving | 7 | 21 | 35 min | GPT |
| AP Science Class Decision - Respect & Collaboration | 7 | 12 | 25 min | GPT |

**Total:** 2 reflections, 33 turns, 14 phase records, 2 Phase 7 messages

---

## 🔍 Common Queries

### Get All Reflections
```sql
SELECT id, title, phase_path, tags
FROM sample_reflections
ORDER BY created_at DESC;
```

### Reconstruct a Conversation
```sql
SELECT
  t.turn_index,
  '🌊 Phase ' || t.phase_number as phase,
  CASE WHEN t.role = 'user' THEN 'USER:' ELSE 'ASSISTANT:' END as speaker,
  t.content
FROM sample_reflection_turns t
WHERE t.reflection_id = 'YOUR_UUID'
ORDER BY t.turn_index;
```

### Compare Session Durations
```sql
SELECT
  title,
  EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 as duration_minutes,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = r.id) as turns
FROM sample_reflections r
ORDER BY duration_minutes;
```

### Find Sessions by Tag
```sql
SELECT title, tags, created_at
FROM sample_reflections
WHERE 'safety' = ANY(tags)
ORDER BY created_at DESC;
```

---

## 🏷️ Tagging Conventions

### Topic Tags
safety, education, schedule, communication, discipline, decisions, finances, holidays, medical, activities

### Pattern Tags
respect, collaboration, boundaries, conflict, flexibility, consistency

### Outcome Tags
full_session, incomplete, breakthrough, resistance, message_created

### Emotion Tags
fear, anger, hurt, overwhelmed, disrespected, excluded, powerless

---

## 📝 Best Practices

### When Parsing Reflections

1. **Always use a SQL file** - Don't manually type 20+ INSERT statements
2. **Escape apostrophes** - Change `It's` → `It''s` in all content
3. **Preserve formatting** - Keep emojis, line breaks, and bullets exactly as shown
4. **Document transitions** - Always provide `advance_reason` for phase changes
5. **Validate immediately** - Run validation script right after parsing
6. **Tag liberally** - More tags = better searchability

### When Writing Queries

1. **Use the views** - `sample_reflection_costs` provides pre-aggregated metrics
2. **Join on reflection_id** - Most queries will need to join multiple tables
3. **Order by turn_index** - Always when reconstructing conversations
4. **Filter by tags** - Use `= ANY(tags)` for tag-based queries

---

## 🚀 Future Enhancements

### Planned Features
- [ ] Automated token estimation based on content length
- [ ] Cost calculation using current OpenAI pricing
- [ ] Sentiment scoring for all turns
- [ ] Pattern recognition (distillation, co-authoring, etc.)
- [ ] Export functionality (markdown, PDF)
- [ ] Analytics dashboard queries
- [ ] Comparison metrics (app vs GPT alignment scoring)

### Infrastructure Improvements
- [ ] Automated parsing script (reduce manual work)
- [ ] Batch import functionality
- [ ] Data validation on insert (triggers)
- [ ] Versioning for schema changes

---

## 📧 Support

### Documentation Issues
If you find errors or omissions in the documentation:
1. Review the [comprehensive guide](./SAMPLE_REFLECTION_PARSING_GUIDE.md)
2. Check the [example SQL](./examples/sample_reflection_parsing_example.sql)
3. Run the [validation script](../scripts/validate_parsed_reflection.sql)

### Database Issues
If you encounter database errors:
1. Check SQL syntax (especially apostrophe escaping)
2. Verify UUIDs are correct
3. Run validation queries from the guide
4. Review [troubleshooting section](./SAMPLE_REFLECTION_PARSING_GUIDE.md#troubleshooting)

---

## 📜 License & Attribution

This documentation is part of the BeAligned v2 project.

**BeH2O® and BeAligned™** are registered methodologies.

---

**Last Updated:** October 22, 2025
**Version:** 1.0
**Maintained By:** BeAligned Development Team
