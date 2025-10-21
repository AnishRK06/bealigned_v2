# BeAligned Chat Versioning System

**Status:** 🚧 In Progress - Database migration pending

## Overview

This system enables admin-controlled versioning of the BeAligned chat reflection engine, allowing side-by-side testing of different AI models, temperatures, and architectural approaches (governance-only vs. vector-enhanced).

## Architecture

### Core Principles

1. **Governance Primacy**: Shared governance + prompt-flow engine is the source of truth across all versions
2. **Version Isolation**: Each version can tune scoring/attenuation without affecting others
3. **Database-Driven**: Version selection and configuration stored in database, not code
4. **Admin-Only Controls**: Version switching and parameter tuning available only in admin mode

### Version Overview

| Version | Name | Edge Function | Model | Approach | Status |
|---------|------|---------------|-------|----------|--------|
| v1 | Governance Only | `chat` | gpt-4o-mini | Legacy system | Admin-only |
| v2 | Current Production | `chat-v2` | gpt-4o | Governance-based | Default |
| v3 | Vector Hybrid (Beta) | `chat-v3` | gpt-4o | Governance + Vector Retrieval | Admin-only |

## Database Schema

### `chat_versions` Table

Stores version configurations:

```sql
CREATE TABLE chat_versions (
  version INT PRIMARY KEY,
  display_name TEXT NOT NULL,
  edge_function_name TEXT NOT NULL,
  default_model TEXT NOT NULL,
  default_temperature NUMERIC NOT NULL CHECK (default_temperature BETWEEN 0 AND 2),
  default_max_tokens INT NOT NULL CHECK (default_max_tokens > 0),
  temperature_min NUMERIC NOT NULL DEFAULT 0,
  temperature_max NUMERIC NOT NULL DEFAULT 1.2,
  max_tokens_cap INT NOT NULL DEFAULT 2000,
  phase_token_overrides JSONB,
  scoring_module TEXT,
  retrieval_module TEXT,
  prompts_module TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_admin_only BOOLEAN NOT NULL DEFAULT false
);
```

### `reflection_sessions` Extensions

Added columns:
- `chat_version INT` - FK to `chat_versions.version`
- `ai_model TEXT` - Session-level model override
- `temperature NUMERIC` - Session-level temperature override
- `max_tokens INT` - Session-level token limit override
- `version_config JSONB` - Flexible config storage

### `v3_vector` Schema

Isolated vector storage for v3:
- `v3_vector.principles` - BeH2O principles and governance content
- `v3_vector.exemplars` - Sample conversation patterns
- `v3_vector.flows` - Flow state and transition patterns

## Code Structure

```
supabase/functions/
├── chat/              # v1 (legacy)
├── chat-v2/           # v2 (current production)
│   ├── index.ts
│   ├── governance.ts  # Version-specific governance
│   ├── prompt-library.ts
│   └── types.ts
├── chat-v3/           # v3 (vector hybrid - future)
│   ├── index.ts
│   ├── prompts.ts     # Version-specific prompt tuning
│   ├── scoring.ts     # Version-specific readiness scoring
│   └── retrieval.ts   # Vector retrieval logic
└── shared/            # Shared across all versions
    ├── types.ts       # Common types
    ├── config/        # Version config loader
    ├── governance/    # Core BeH2O principles
    ├── flow/          # State machine logic
    ├── providers/     # OpenAI/Anthropic adapters
    └── telemetry/     # Trace logging
```

### Shared vs Per-Version Code

**Keep in `shared/` (single source):**
- Core governance (BeH2O principles, guardrails)
- Flow engine (state machine, readiness, CLEAR framework)
- Provider adapters (OpenAI/Anthropic, token counting)
- Telemetry (trace writer)
- Config loader (version resolution, parameter clamping)

**Keep in version folders (version-specific):**
- Prompt augmenters (how prompts are enhanced)
- Scoring logic (readiness thresholds, weights)
- Retrieval logic (v3 only: vector queries)

## Implementation Status

### ✅ Completed

1. **Database Migration Script**: `MANUAL_MIGRATION_chat_versions.sql`
   - Creates `chat_versions` table
   - Creates `v3_vector` schema
   - Seeds v1, v2, v3 configurations
   - Backfills existing sessions to v2

2. **Shared Module Structure**:
   - `shared/types.ts` - Common types across versions
   - `shared/config/index.ts` - Version config loader and parameter clamping

### 🚧 In Progress

3. **Shared Governance Module**: Extract from `chat-v2/governance.ts`
4. **Shared Flow Engine**: State machine logic
5. **Shared Providers**: OpenAI/Anthropic adapters
6. **Admin Header Component**: UI for version/model/temperature/tokens selection

### 📋 Pending

7. **Refactor chat-v2**: Use shared modules
8. **Scaffold chat-v3**: With vector retrieval
9. **Eval Script**: Replay conversations across versions
10. **Frontend Routing**: Version-based endpoint selection

## Installation

### 1. Run Database Migration

Open Supabase SQL Editor and run:

```bash
# Copy contents of MANUAL_MIGRATION_chat_versions.sql
# Paste into SQL Editor
# Execute
```

Verify:
```sql
SELECT * FROM chat_versions;
SELECT COUNT(*) FROM reflection_sessions WHERE chat_version IS NOT NULL;
```

### 2. Deploy Edge Functions

```bash
# Deploy v2 (already exists)
npx supabase functions deploy chat-v2

# Deploy v3 (once scaffolded)
npx supabase functions deploy chat-v3
```

### 3. Frontend Integration

Update chat request routing:

```typescript
import { getChatEndpoint } from '@/lib/chatVersionRouter'

const version = session.chat_version || 2
const endpoint = getChatEndpoint(version)

const response = await fetch(endpoint, {
  method: 'POST',
  body: JSON.stringify({ userInput, currentPhase, flowState })
})
```

## Admin Controls

### Version Selection UI

Located at top of chat screen (admin mode only):

```
┌─────────────────────────────────┐
│ Version: [v1] [v2] [v3]        │
│ Model: [gpt-4o ▼]              │
│ Temperature: ━━━━○━━━━ 0.7     │
│ Max Tokens: [1500]             │
└─────────────────────────────────┘
```

**Behavior:**
- Changing version **creates new session** (never mix versions in one session)
- Overrides are clamped to version limits
- Stored in `reflection_sessions` table

### Security

- Admin controls visible only when `profiles.is_admin = true`
- `is_admin_only` versions hidden from non-admin users
- RLS policies enforce admin-only writes to `chat_versions` and `v3_vector.*`

## Testing & Evaluation

### Replay Conversations

```bash
# Replay same conversation across all versions
npm run eval:replay --session=<session_id> --versions=1,2,3
```

Outputs CSV with:
- Version, Phase, Readiness, Response, Model, Tokens Used

### A/B Testing

1. Admin creates session with v2
2. Admin duplicates session, switches to v3
3. Same user input to both
4. Compare readiness scores, response quality, token usage

## Troubleshooting

### Migration Issues

**Issue:** `relation "users" does not exist`
**Fix:** Use `profiles` table with `is_admin` boolean

**Issue:** Migration history mismatch
**Fix:** Run migration manually in SQL Editor console (preferred)

### Version Not Found

**Issue:** `Version X not found`
**Fix:** Verify `chat_versions` table is seeded:
```sql
SELECT * FROM chat_versions;
```

### Default Version

**Issue:** No default version set
**Fix:**
```sql
UPDATE chat_versions SET is_default = true WHERE version = 2;
```

## Roadmap

### Phase 1: Foundation (Current)
- ✅ Database schema
- ✅ Shared config module
- 🚧 Shared governance extraction

### Phase 2: Admin Controls
- 🚧 Admin header component
- 📋 Frontend routing
- 📋 Session forking on version change

### Phase 3: V3 Development
- 📋 Vector retrieval module
- 📋 Embeddings pipeline
- 📋 Retrieval quality metrics

### Phase 4: Evaluation
- 📋 Replay script
- 📋 A/B testing framework
- 📋 Version comparison dashboard

## References

- **Design Doc**: ChatGPT conversation (October 14, 2025)
- **Database Migration**: `MANUAL_MIGRATION_chat_versions.sql`
- **Shared Types**: `supabase/functions/shared/types.ts`
- **Config Module**: `supabase/functions/shared/config/index.ts`
