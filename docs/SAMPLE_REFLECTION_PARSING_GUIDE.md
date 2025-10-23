# Sample Reflection Parsing Guide

## Overview

This guide provides step-by-step instructions for parsing BeAligned GPT reflections into the `sample_reflections` database infrastructure for storage, analysis, and reconstruction.

## Table of Contents

1. [Database Schema Overview](#database-schema-overview)
2. [Parsing Workflow](#parsing-workflow)
3. [Step-by-Step Instructions](#step-by-step-instructions)
4. [SQL Patterns & Templates](#sql-patterns--templates)
5. [Common Scenarios](#common-scenarios)
6. [Validation & Quality Checks](#validation--quality-checks)
7. [Troubleshooting](#troubleshooting)

---

## Database Schema Overview

### Core Tables

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `sample_reflections` | Session metadata | `id`, `title`, `phase_path`, `tags`, `engine_version` |
| `sample_reflection_phases` | Phase-level tracking | `phase_number`, `phase_name`, `turn_count`, `entry_reason`, `exit_reason` |
| `sample_reflection_turns` | Conversation turns | `turn_index`, `role`, `content`, `advance_decision`, `advance_reason` |
| `sample_reflection_message_builds` | Phase 7 messages | `combined_draft`, `template_used`, `final_sentiment` |
| `sample_reflection_creative_sets` | Phase 6 options | `user_idea_input`, `system_options`, `selected_option` |
| `sample_reflection_branches` | Non-linear flow | `from_phase`, `to_phase`, `reason` |

### Supporting Infrastructure

- **View:** `sample_reflection_costs` - Aggregates token/cost metrics
- **Enums:** `turn_role` (user/assistant), `turn_source` (openai/db_snippet/hybrid/system)
- **Trigger:** `log_reflection_turn_metrics()` - Auto-calculates total tokens and costs

---

## Parsing Workflow

```
1. Read GPT Reflection
   ↓
2. Identify Session Metadata (title, tags, phase path)
   ↓
3. Create Main Reflection Record
   ↓
4. Parse Each Turn (user/assistant)
   ↓
5. Identify Phase Transitions (advance_decision = true)
   ↓
6. Create Phase Metadata Records
   ↓
7. Extract Phase 7 Message (if present)
   ↓
8. Validate & Reconstruct
```

---

## Step-by-Step Instructions

### Step 1: Analyze the Reflection

Before parsing, identify:

- **Session characteristics:**
  - What's the core issue/situation?
  - Which phases were completed? (1-7)
  - Total conversation turns
  - Approximate duration (if timestamps available)

- **Key metadata:**
  - Appropriate title (concise, descriptive)
  - Tags (safety, education, communication, etc.)
  - Engine version (e.g., "BeAligned Beta Lite GPT", "chat-v2", etc.)

### Step 2: Create the Main Reflection Record

**SQL Template:**

```sql
INSERT INTO sample_reflections (
  title,
  created_at,
  completed_at,
  current_phase,
  active,
  phase_path,
  tags,
  engine_version
) VALUES (
  'Descriptive Title Here',
  '2025-10-22 03:00:00+00',  -- Session start timestamp
  '2025-10-22 03:25:00+00',  -- Session end timestamp (or NULL if incomplete)
  7,                          -- Final phase reached (1-7)
  false,                      -- false if completed, true if ongoing
  ARRAY['1', '2', '3', '4', '5', '6', '7'],  -- Phases traversed
  ARRAY['tag1', 'tag2', 'tag3'],
  'BeAligned Beta Lite GPT'
)
RETURNING id;
```

**Important:** Save the returned `id` - you'll use it for all subsequent inserts.

### Step 3: Parse Conversation Turns

Create a SQL file for all turns to keep them organized.

**Turn Parsing Rules:**

1. **Number turns sequentially** starting from 1
2. **Assign phase numbers** based on where the turn occurs
3. **Mark phase transitions** with `advance_decision = true` and provide `advance_reason`
4. **Escape apostrophes** by doubling them: `It's` → `It''s`
5. **Preserve formatting** including emojis, line breaks, and bullet points

**SQL Template for User Turn:**

```sql
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID_HERE',
  1,                    -- Phase number (1-7)
  1,                    -- Turn index (sequential)
  'user',               -- Always 'user' for user turns
  'User message content here with apostrophes escaped: don''t, can''t, it''s',
  '2025-10-22 03:00:00+00',
  'system'              -- Usually 'system' for user input
);
```

**SQL Template for Assistant Turn (with Phase Transition):**

```sql
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,
  advance_decision,
  advance_reason
) VALUES (
  'REFLECTION_ID_HERE',
  1,                    -- Current phase
  2,                    -- Turn index
  'assistant',
  'Assistant response content here...

🌊 Phase 2: WHAT''S BENEATH THAT?

Next phase content...',
  '2025-10-22 03:01:00+00',
  'openai',
  'gpt-4o',
  true,                 -- true if this turn advances to next phase
  'User named situation authentically - clear issue identified'
);
```

### Step 4: Identify Phase Transitions

**How to Identify a Phase Transition:**

Look for assistant responses that:
1. Include the next phase header (e.g., "🌊 Phase 2: WHAT'S BENEATH THAT?")
2. Mark the completion of the current phase's objective
3. Introduce the next phase's question/activity

**Typical Advancement Reasons:**

| Phase | Example Advance Reasons |
|-------|------------------------|
| 1 → 2 | "User named situation authentically" |
| 2 → 3 | "User identified emotional layers: fear → powerlessness → values" |
| 3 → 4 | "User connected to core why: safety, collaboration, etc." |
| 4 → 5 | "User made authentic attempt at perspective-taking" |
| 5 → 6 | "User considered child's experience with compassion" |
| 6 → 7 | "User selected message creation" or "User engaged with solution options" |
| 7 → End | "User accepted draft - session complete" |

### Step 5: Create Phase Metadata Records

After parsing all turns, create phase metadata summary.

**SQL Template:**

```sql
INSERT INTO sample_reflection_phases (
  reflection_id,
  phase_number,
  phase_name,
  started_at,
  ended_at,
  turn_count,
  entry_reason,
  exit_reason
) VALUES
  ('REFLECTION_ID', 1, 'LET''S NAME IT',
   '2025-10-22 03:00:00+00', '2025-10-22 03:01:00+00',
   3, 'Session start', 'User named situation clearly'),
  ('REFLECTION_ID', 2, 'WHAT''S BENEATH THAT?',
   '2025-10-22 03:01:00+00', '2025-10-22 03:03:00+00',
   2, 'Transition from Phase 1', 'User identified core feelings'),
  -- ... continue for all phases (1-7)
  ('REFLECTION_ID', 7, 'CO-AUTHOR THE MESSAGE',
   '2025-10-22 03:12:00+00', '2025-10-22 03:25:00+00',
   1, 'User requested message creation', 'Message delivered - session complete');
```

**Phase Names Reference:**

1. "LET'S NAME IT"
2. "WHAT'S BENEATH THAT?"
3. "YOUR WHY"
4. "STEP INTO YOUR CO-PARENT'S SHOES"
5. "SEE THROUGH YOUR CHILD'S EYES"
6. "EXPLORE ALIGNED OPTIONS"
7. "CO-AUTHOR THE MESSAGE"

### Step 6: Extract Phase 7 Message (if present)

If the reflection reached Phase 7 and produced a message:

**SQL Template:**

```sql
INSERT INTO sample_reflection_message_builds (
  reflection_id,
  phase_number,
  created_at,
  draft_stage,
  combined_draft,
  template_used,
  final_sentiment,
  is_final
) VALUES (
  'REFLECTION_ID',
  7,
  '2025-10-22 03:12:00+00',
  1,                          -- Draft iteration (usually 1 for first draft)
  'Hi [Co-parent''s name],
I wanted to check in about...
Thanks for hearing me.',
  'CLEAR framework',          -- Usually "CLEAR framework"
  'Calm, protective, invitational',  -- Sentiment description
  true                        -- true if user accepted, false if still iterating
)
RETURNING id;
```

### Step 7: Execute SQL and Validate

**Execute the SQL:**

```bash
PGPASSWORD=<DB_PASSWORD> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
  -p 5432 -d postgres -U postgres \
  -f /path/to/your_parsing_script.sql
```

**Validation Query:**

```sql
-- Validate session was parsed correctly
SELECT
  r.title,
  r.phase_path,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = r.id) as total_turns,
  (SELECT COUNT(*) FROM sample_reflection_phases WHERE reflection_id = r.id) as phases_tracked,
  (SELECT COUNT(*) FROM sample_reflection_message_builds WHERE reflection_id = r.id) as messages_created
FROM sample_reflections r
WHERE r.id = 'REFLECTION_ID';
```

---

## SQL Patterns & Templates

### Quick Reference: Full Parsing Template

```sql
-- 1. Create reflection session
INSERT INTO sample_reflections (...) VALUES (...) RETURNING id;
-- Save the returned ID as REFLECTION_ID

-- 2. Insert all turns
INSERT INTO sample_reflection_turns (...) VALUES (...);  -- Turn 1
INSERT INTO sample_reflection_turns (...) VALUES (...);  -- Turn 2
-- ... continue for all turns

-- 3. Create phase metadata
INSERT INTO sample_reflection_phases (...) VALUES
  (...), -- Phase 1
  (...), -- Phase 2
  (...); -- ... all phases

-- 4. Insert Phase 7 message (if applicable)
INSERT INTO sample_reflection_message_builds (...) VALUES (...);
```

### Handling Special Content

**Apostrophes & Quotes:**

```sql
-- WRONG: Will cause SQL error
content = 'User said "It's important"'

-- RIGHT: Escape apostrophes by doubling
content = 'User said "It''s important"'
```

**Multi-line Content:**

```sql
-- Use multi-line strings in PostgreSQL
content = 'Line 1
Line 2
Line 3'
```

**Emojis:**

```sql
-- Emojis work fine, just include them
content = '🌊 Phase 1: LET''S NAME IT

What''s the situation?'
```

---

## Common Scenarios

### Scenario 1: Full 7-Phase Session

- Parse all 7 phases sequentially
- Mark phase transitions with `advance_decision = true`
- Create Phase 7 message record
- Set `active = false` and `completed_at` timestamp

### Scenario 2: Incomplete Session (User Dropped Off)

- Only parse phases that were completed
- Set `current_phase` to last phase reached
- Set `completed_at = NULL`
- Set `active = true` (session still in progress)
- Don't create Phase 7 message if not reached

### Scenario 3: Non-Linear Flow (User Revisited Phase)

If user went back to a previous phase:

```sql
-- Record the branch
INSERT INTO sample_reflection_branches (
  reflection_id,
  from_phase,
  to_phase,
  reason,
  created_at
) VALUES (
  'REFLECTION_ID',
  5,  -- Was in Phase 5
  3,  -- Went back to Phase 3
  'User needed to re-clarify their why before continuing',
  '2025-10-22 03:15:00+00'
);

-- Update phase_path to reflect actual journey
UPDATE sample_reflections
SET phase_path = ARRAY['1','2','3','4','5','3','4','5','6','7']
WHERE id = 'REFLECTION_ID';
```

### Scenario 4: Multiple Message Iterations (Phase 7)

If user requested revisions to the message:

```sql
-- First draft
INSERT INTO sample_reflection_message_builds (
  reflection_id, phase_number, draft_stage, combined_draft, is_final
) VALUES (
  'REFLECTION_ID', 7, 1, 'First draft content...', false
);

-- Second draft (after user feedback)
INSERT INTO sample_reflection_message_builds (
  reflection_id, phase_number, draft_stage, combined_draft, is_final
) VALUES (
  'REFLECTION_ID', 7, 2, 'Revised draft content...', false
);

-- Final draft
INSERT INTO sample_reflection_message_builds (
  reflection_id, phase_number, draft_stage, combined_draft, is_final
) VALUES (
  'REFLECTION_ID', 7, 3, 'Final approved draft...', true
);
```

### Scenario 5: Phase 6 with Creative Options

If Phase 6 presented creative options:

```sql
INSERT INTO sample_reflection_creative_sets (
  reflection_id,
  phase_number,
  created_at,
  user_idea_input,
  system_options,
  selected_option,
  creative_score
) VALUES (
  'REFLECTION_ID',
  6,
  '2025-10-22 03:10:00+00',
  'User mentioned wanting to try a calm approach',
  '{"option1": "Document and stay steady", "option2": "Model no-conflict path", "option3": "Use logistics as language"}'::jsonb,
  'option3',
  8.5  -- Quality/creativity score (optional)
);
```

---

## Validation & Quality Checks

### Required Validation Queries

**1. Verify Turn Count Matches Phase Metadata:**

```sql
-- Should return 0 rows if counts match
SELECT
  p.reflection_id,
  p.phase_number,
  p.turn_count as metadata_count,
  COUNT(t.id) as actual_turn_count
FROM sample_reflection_phases p
LEFT JOIN sample_reflection_turns t
  ON t.reflection_id = p.reflection_id AND t.phase_number = p.phase_number
WHERE p.reflection_id = 'REFLECTION_ID'
GROUP BY p.reflection_id, p.phase_number, p.turn_count
HAVING p.turn_count != COUNT(t.id);
```

**2. Verify Phase Path Matches Actual Phases:**

```sql
SELECT
  r.phase_path,
  ARRAY_AGG(DISTINCT p.phase_number ORDER BY p.phase_number) as actual_phases
FROM sample_reflections r
JOIN sample_reflection_phases p ON p.reflection_id = r.id
WHERE r.id = 'REFLECTION_ID'
GROUP BY r.id, r.phase_path;

-- phase_path should match actual_phases
```

**3. Verify All Phase Transitions Have Advance Reasons:**

```sql
-- Should return 0 rows if all transitions documented
SELECT turn_index, phase_number, LEFT(content, 50)
FROM sample_reflection_turns
WHERE reflection_id = 'REFLECTION_ID'
  AND advance_decision = true
  AND (advance_reason IS NULL OR advance_reason = '');
```

**4. Reconstruct Full Conversation:**

```sql
SELECT
  t.turn_index,
  '🌊 Phase ' || t.phase_number || ': ' || p.phase_name as phase,
  CASE WHEN t.role = 'user' THEN 'USER:' ELSE 'ASSISTANT:' END as speaker,
  LEFT(t.content, 100) || '...' as preview,
  CASE WHEN t.advance_decision THEN '▶️ ' || t.advance_reason ELSE '' END as transition
FROM sample_reflection_turns t
JOIN sample_reflection_phases p
  ON p.reflection_id = t.reflection_id AND p.phase_number = t.phase_number
WHERE t.reflection_id = 'REFLECTION_ID'
ORDER BY t.turn_index;
```

### Quality Checklist

Before marking a parsing complete:

- [ ] All apostrophes properly escaped (doubled)
- [ ] All emojis preserved in content
- [ ] Line breaks and formatting intact
- [ ] Phase transitions marked with `advance_decision = true`
- [ ] Advance reasons documented for all transitions
- [ ] Phase metadata turn counts match actual turns
- [ ] Phase 7 message captured (if session reached Phase 7)
- [ ] Session duration reasonable (check timestamps)
- [ ] Tags accurately describe session content
- [ ] Title is descriptive and concise
- [ ] Can fully reconstruct conversation from database

---

## Troubleshooting

### Common Errors

**Error: "syntax error at or near..."**

**Cause:** Unescaped apostrophe in SQL string

**Solution:**
```sql
-- WRONG
content = 'It's important'

-- RIGHT
content = 'It''s important'
```

---

**Error: "duplicate key value violates unique constraint"**

**Cause:** Trying to insert the same turn_index twice

**Solution:** Verify turn_index values are sequential and unique within the reflection

---

**Error: "null value in column 'reflection_id' violates not-null constraint"**

**Cause:** Forgot to replace placeholder REFLECTION_ID with actual UUID

**Solution:** Always use the UUID returned from the initial `sample_reflections` INSERT

---

**Error: Phase turn counts don't match**

**Cause:** Miscounted turns when creating phase metadata

**Solution:** Run this query to get accurate counts:

```sql
SELECT
  phase_number,
  COUNT(*) as actual_turns
FROM sample_reflection_turns
WHERE reflection_id = 'REFLECTION_ID'
GROUP BY phase_number
ORDER BY phase_number;
```

---

### Best Practices

1. **Always use a SQL file for turns** - Don't try to insert 20+ turns via individual commands
2. **Test with a single turn first** - Verify your escaping and formatting before parsing the whole session
3. **Use consistent timestamps** - Increment by reasonable intervals (30s-2min between turns)
4. **Document unusual patterns** - If the session had unique flow, add notes to `summary` field
5. **Validate immediately** - Run validation queries right after parsing
6. **Keep original GPT text** - Don't "fix" grammar or formatting, preserve exactly as shown
7. **Tag liberally** - More tags = better searchability later

---

## Example: Complete Parsing Session

See `/docs/examples/sample_reflection_parsing_example.sql` for a fully commented example parsing session.

---

## Future Enhancements

As the infrastructure evolves, consider adding:

- **Token estimation** - Add prompt_tokens_est, completion_tokens_est based on content length
- **Cost tracking** - Estimate costs using current OpenAI pricing
- **Sentiment scoring** - Add sentiment analysis scores to turns
- **Pattern tagging** - Tag specific BeH2O patterns (distillation, co-authoring, etc.)
- **Comparison metrics** - Score similarity to GPT baseline

---

## Support & Questions

If you encounter issues or have questions about parsing:

1. Review this guide and the examples
2. Check the validation queries
3. Examine existing parsed reflections in the database
4. Refer to `/docs/DATABASE_SCHEMA.md` for detailed schema documentation

---

**Last Updated:** October 22, 2025
**Version:** 1.0
**Maintained By:** BeAligned Development Team
