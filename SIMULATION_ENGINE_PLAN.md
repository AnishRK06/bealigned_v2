# Governance Simulation Engine - Planning Document

**Status:** 📋 PLANNED - Not yet implemented
**Priority:** Medium (implement after current governance stabilizes)
**Estimated Effort:** 14-20 hours across 3 phases
**Created:** October 23, 2025

---

## Executive Summary

A visual regression testing system that replays historical reflection sessions through modified edge functions, comparing responses side-by-side to quantitatively validate governance improvements before production deployment.

**Key Benefit:** Know exactly how governance changes affect responses BEFORE deploying to users.

---

## Current State (October 2025)

### What We Have Now
- ✅ chat-v2 Edge Function with hardcoded governance (governance.ts)
- ✅ Historical reflection sessions in database
- ✅ Recent governance improvements based on Trina feedback
- ✅ Manual testing by Trina on live sessions

### What's Missing
- ❌ No way to test governance changes before deployment
- ❌ No quantitative validation of improvements
- ❌ No regression detection (ensuring fixes don't break what works)
- ❌ No visual comparison of old vs new responses
- ❌ No historical tracking of governance iterations

---

## Problem Statement

**Current Process:**
1. Receive feedback from Trina
2. Update governance.ts based on feedback
3. Deploy to production (hope it works)
4. Wait for Trina to test manually
5. Discover issues in production

**Risks:**
- No validation before deployment
- Breaking changes discovered by users
- Difficult to measure actual improvement
- No way to A/B test governance approaches
- Can't roll back easily if issues arise

---

## Proposed Solution: Multi-Version Governance + Visual Replay

### Core Components

#### 1. **Governance Version Database**
Store multiple governance versions in database instead of hardcoding in TypeScript files.

**Benefits:**
- Test multiple versions simultaneously
- Easy rollback if issues arise
- Track history of all changes
- A/B test different approaches

**Schema:**
```sql
governance_versions (
  - version_name
  - core_governance (text)
  - phase_guidance (jsonb)
  - git_commit_hash
  - is_production
  - created_at
)
```

#### 2. **Dynamic Governance Loading**
Modify chat-v2 to accept `governanceVersionId` parameter, loading governance from database instead of hardcoded file.

**Current:**
```typescript
// Hardcoded in governance.ts
import { buildSystemPrompt } from './governance.ts'
```

**Proposed:**
```typescript
// Load dynamically from database
const governance = await loadGovernance(governanceVersionId)
const systemPrompt = buildSystemPromptFromGovernance(governance, ...)
```

#### 3. **Simulation Engine**
Edge function that replays historical sessions through current (or any) governance version.

**Process:**
1. Load original session messages (user inputs only)
2. Replay through chat-v2 with specified governance version
3. Compare new AI responses to original responses
4. Analyze differences and compute metrics

#### 4. **Visual Replay Interface**
Split-screen UI showing original vs simulated responses side-by-side with real-time playback.

**Features:**
- Play/pause/step through messages
- Inline annotations (✅ improvements, ⚠️ issues)
- Timeline with jump-to markers
- Live metrics panel
- Export as video

---

## Architecture Design

### Database Schema

```sql
-- Store governance versions
CREATE TABLE governance_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_name TEXT NOT NULL,
  git_commit_hash TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  created_by UUID REFERENCES profiles(id),
  is_production BOOLEAN DEFAULT false,
  is_draft BOOLEAN DEFAULT false,
  description TEXT,

  -- Actual governance content
  core_governance TEXT NOT NULL,
  phase_guidance JSONB NOT NULL,

  -- Metadata
  based_on_version UUID REFERENCES governance_versions(id),
  changes_summary TEXT,
  test_results JSONB
);

-- Track deployments
CREATE TABLE governance_deployment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  governance_version_id UUID REFERENCES governance_versions(id),
  deployed_at TIMESTAMP DEFAULT NOW(),
  deployed_by UUID REFERENCES profiles(id),
  environment TEXT DEFAULT 'production'
);

-- Simulation runs
CREATE TABLE simulation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  governance_version_id UUID REFERENCES governance_versions(id),
  run_date TIMESTAMP DEFAULT NOW(),
  sessions_tested INT,
  overall_improvement_score FLOAT,
  status TEXT,
  summary JSONB,
  created_by UUID REFERENCES profiles(id)
);

-- Simulated sessions
CREATE TABLE simulation_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES simulation_runs(id),
  original_session_id UUID REFERENCES reflection_sessions(id),
  original_governance_version TEXT,
  new_governance_version_id UUID REFERENCES governance_versions(id),
  improvement_score FLOAT,
  status TEXT
);

-- Message comparisons
CREATE TABLE simulation_message_comparisons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  simulation_session_id UUID REFERENCES simulation_sessions(id),
  sequence_number INT,
  user_message TEXT,
  original_ai_response TEXT,
  new_ai_response TEXT,
  original_phase INT,
  new_phase INT,
  differences JSONB,
  metrics JSONB,
  improvement_score FLOAT
);

-- Metrics
CREATE TABLE simulation_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  simulation_session_id UUID REFERENCES simulation_sessions(id),
  metric_category TEXT,
  metric_name TEXT,
  old_value FLOAT,
  new_value FLOAT,
  improved BOOLEAN,
  weight FLOAT DEFAULT 1.0
);

-- Add to existing tables
ALTER TABLE reflection_sessions
ADD COLUMN governance_version_id UUID REFERENCES governance_versions(id);
```

### Edge Functions

#### `simulate-session`
**Purpose:** Replay historical session through specified governance version(s)

**Input:**
```typescript
{
  originalSessionId: string
  governanceVersionIds: string[]  // Test multiple versions
  saveResults: boolean
}
```

**Output:**
```typescript
{
  originalSessionId: string
  results: [
    {
      governanceVersionId: string
      governanceVersionName: string
      messages: [
        { userMessage, aiResponse, phase, readiness }
      ]
    }
  ]
}
```

#### `compare-sessions`
**Purpose:** Analyze differences and compute improvement metrics

**Metrics Computed:**
- **Repetition Score:** Count of repeated questions (lower is better)
- **Exact Language Score:** Count of quoted user phrases (higher is better)
- **Emotional Depth Score:** Ratio of deep vs surface emotions (higher is better)
- **Sequencing Score:** Count of sequencing violations (lower is better)
- **Phase Alignment Score:** How well phases match GPT samples (higher is better)

#### `governance-loader`
**Purpose:** Load governance from database with caching

**Functions:**
- `loadGovernance(versionId)` - Load specific version
- `loadProductionGovernance()` - Load currently deployed version
- `buildSystemPromptFromGovernance()` - Generate system prompt from loaded governance

### Modified Edge Function: chat-v2

**Changes Required:**
1. Add `governanceVersionId` optional parameter to request
2. Load governance from database instead of hardcoded file
3. Track which governance version was used in response
4. Save governance_version_id to reflection_sessions

**Backward Compatibility:**
- If no `governanceVersionId` provided, load production version
- Existing sessions continue to work normally
- No breaking changes to API

### Admin UI Components

#### `GovernanceManager`
**Purpose:** Manage governance versions (create, edit, deploy)

**Features:**
- List all versions with metadata
- Create new draft versions
- Edit draft versions
- Deploy version to production
- Archive old versions

#### `SimulationReplay`
**Purpose:** Visual split-screen replay of simulated sessions

**Features:**
- Split-screen: Original vs Simulated
- Playback controls (play, pause, step, speed)
- Timeline with jump markers
- Inline annotations
- Live metrics panel
- Export as video

**Visual Example:**
```
┌──────────────────────┬──────────────────────┐
│   Original (Oct 22)  │   Simulated (Oct 23) │
├──────────────────────┼──────────────────────┤
│ 👤 User: "frustrated"│ 👤 User: "frustrated"│
│                      │                      │
│ 🤖 "What is it about │ 🤖 "I hear deep      │
│    this that feels   │    frustration.      │
│    important?"       │    Beneath that..."  │
│                      │                      │
│ ⚠️ Skipped depth    │ ✅ Explored depth    │
│ Score: 62/100        │ Score: 91/100        │
└──────────────────────┴──────────────────────┘
```

#### `SimulationDashboard`
**Purpose:** Run simulations and view results

**Features:**
- Select test sessions
- Choose governance versions to compare
- Run simulation
- View results summary
- Access detailed replay

---

## Implementation Phases

### Phase 1: Foundation (4-6 hours)
**Goal:** Get basic governance versioning working

**Tasks:**
1. Create database schema
   - governance_versions table
   - governance_deployment table
   - Add governance_version_id to reflection_sessions

2. Migrate current governance to database
   - Extract governance.ts content
   - Insert as initial version in database
   - Mark as production

3. Create governance-loader.ts
   - loadGovernance() function
   - loadProductionGovernance() function
   - buildSystemPromptFromGovernance() function
   - Implement caching

4. Modify chat-v2/index.ts
   - Accept optional governanceVersionId parameter
   - Load governance from database
   - Save governance_version_id to sessions
   - Maintain backward compatibility

**Testing:**
- Verify chat-v2 works with database governance
- Confirm production sessions still work
- Test loading specific version

**Deliverables:**
- ✅ Database schema created
- ✅ Current governance migrated
- ✅ chat-v2 loads governance dynamically
- ✅ All existing functionality works

---

### Phase 2: Simulation Engine (4-6 hours)
**Goal:** Build simulation and comparison logic

**Tasks:**
1. Create simulation schema
   - simulation_runs table
   - simulation_sessions table
   - simulation_message_comparisons table
   - simulation_metrics table

2. Build simulate-session Edge Function
   - Load original session messages
   - Replay through chat-v2 with specified governance
   - Support multiple governance versions
   - Save results to database

3. Build compare-sessions Edge Function
   - Compute repetition score
   - Compute exact language score
   - Compute emotional depth score
   - Compute sequencing score
   - Detect specific improvements/regressions

4. Create metric analyzers
   - analyzeRepetition()
   - analyzeExactLanguage()
   - analyzeEmotionalDepth()
   - analyzeSequencing()
   - detectSequencingViolations()

**Testing:**
- Simulate Trina's 3 test sessions
- Verify metrics are accurate
- Confirm improvements detected correctly

**Deliverables:**
- ✅ Simulation engine functional
- ✅ Metrics computed accurately
- ✅ Results saved to database

---

### Phase 3: Visual UI (6-8 hours)
**Goal:** Build admin interface for testing and deployment

**Tasks:**
1. Build GovernanceManager component
   - List all versions
   - Create draft version
   - Edit draft version
   - Deploy to production
   - Archive old versions

2. Build SimulationReplay component
   - Split-screen layout
   - Message panels (original vs simulated)
   - Playback controls
   - Timeline with markers
   - Annotation badges

3. Build SimulationDashboard component
   - Session selector
   - Version selector
   - Run simulation button
   - Progress indicator
   - Results summary

4. Add visual polish
   - Animations (typing effects)
   - Color coding (improvements vs issues)
   - Metrics panel
   - Export functionality

**Testing:**
- Test with Trina's sessions
- Verify visual replay is accurate
- Confirm metrics display correctly

**Deliverables:**
- ✅ Complete admin UI
- ✅ Visual replay functional
- ✅ Deployment workflow working

---

## Workflow Example

### Typical Usage Pattern

**1. Receive Feedback**
```
Trina reports: "AI is repeating questions"
```

**2. Create Draft Governance**
```typescript
// In Admin UI
const draft = await createGovernanceDraft({
  name: "Fix: Anti-Repetition Protocol",
  basedOn: currentProduction,
  changes: {
    core_governance: `...add anti-repetition rules...`
  }
})
```

**3. Test Against Historical Sessions**
```typescript
// Run simulation
const results = await runSimulation({
  governanceVersionIds: [currentProduction, draft.id],
  testSessionIds: trinaTestSessions
})
```

**4. Review Visual Replay**
```
Open SimulationReplay component
Watch side-by-side comparison
See annotations: ⚠️ Old: Repeated question | ✅ New: Advanced
Overall improvement: +28%
```

**5. Deploy if Validated**
```typescript
if (results.improvement > 0.15) {
  await deployGovernance(draft.id, 'production')
}
```

**6. Monitor Production**
```
New sessions use new governance
Can roll back instantly if issues arise
```

---

## Metrics & Success Criteria

### Key Metrics Tracked

1. **Repetition Score**
   - Count of repeated questions within same phase
   - Target: 0 repetitions

2. **Exact Language Score**
   - Count of quoted user phrases in three-why recap
   - Target: 5+ quotes per recap

3. **Emotional Depth Score**
   - Ratio: deep emotions / surface emotions
   - Target: Ratio > 1.0 (more deep than surface)

4. **Sequencing Score**
   - Count of sequencing violations
   - Violations: asking before showing, etc.
   - Target: 0 violations

5. **Phase Alignment Score**
   - Comparison to GPT baseline samples
   - Target: 90%+ alignment

6. **Overall Improvement Score**
   - Weighted average of all metrics
   - Target: +15% or higher to deploy

### Success Criteria for Deployment

**Must Have (Go/No-Go):**
- ✅ No repetitions detected
- ✅ No sequencing violations
- ✅ No regressions in working areas

**Should Have (Quality Bar):**
- ✅ +15% overall improvement
- ✅ Exact language score improved
- ✅ Emotional depth score improved

**Nice to Have (Bonus):**
- ✅ +20% overall improvement
- ✅ All 5 metrics improved
- ✅ Zero issues found in replay

---

## Benefits

### For Development Team
1. **Confidence in Deployments** - Know changes work before going live
2. **Faster Iteration** - Test ideas without risking production
3. **Data-Driven Decisions** - Quantitative validation vs gut feel
4. **Regression Prevention** - Catch breaking changes before users do
5. **Historical Tracking** - See improvement trajectory over time

### For Trina (Product/Testing)
1. **Visual Validation** - See exactly how responses improved
2. **Less Manual Testing** - Automated regression testing
3. **Faster Feedback Loop** - Test governance changes instantly
4. **Clear Communication** - Show stakeholders exact improvements

### For End Users
1. **Higher Quality** - Only deploy validated improvements
2. **Fewer Bugs** - Regressions caught before production
3. **Consistent Experience** - Validated governance ensures quality

---

## Risks & Mitigations

### Technical Risks

**Risk 1: Database governance slower than hardcoded**
- **Mitigation:** Implement aggressive caching in governance-loader
- **Fallback:** Keep critical paths in code if performance issues

**Risk 2: Simulation results don't match real sessions**
- **Mitigation:** Run parallel testing (simulate while real session runs)
- **Validation:** Compare simulation to actual for 10+ sessions

**Risk 3: Database governance makes debugging harder**
- **Mitigation:** Include version info in all logs
- **Tooling:** Add governance viewer in admin panel

### Product Risks

**Risk 1: Over-reliance on metrics, missing qualitative issues**
- **Mitigation:** Metrics supplement, don't replace, Trina's testing
- **Process:** Always have Trina review before production deploy

**Risk 2: Simulation gives false confidence**
- **Mitigation:** Start with parallel testing (compare to actual)
- **Validation:** Validate simulation accuracy first

---

## Dependencies

### Technical Dependencies
- ✅ Supabase database (already in place)
- ✅ Edge Functions (already in place)
- ✅ OpenAI API (already in place)
- ✅ Admin authentication (already in place)

### Prerequisites
- ✅ Current governance stabilized (Oct 23 fixes deployed)
- ✅ Trina validates current governance improvements
- ⏳ At least 10-15 test sessions in database
- ⏳ Clear understanding of key metrics

---

## Future Enhancements

### Phase 4: Advanced Features (Future)

1. **Automated Regression Tests**
   - Run simulation on every governance change
   - CI/CD integration
   - Block deployment if regressions detected

2. **Multi-Variant Testing**
   - Test 3-5 governance variants simultaneously
   - Automatic ranking by metrics
   - Suggest optimal combination

3. **Video Export**
   - Export replay as MP4
   - Share with stakeholders
   - Use in presentations

4. **Baseline GPT Comparison**
   - Compare to original BeAligned GPT
   - Track parity score
   - Identify gaps vs gold standard

5. **Real-Time Monitoring**
   - Monitor production governance performance
   - Alert if metrics degrade
   - Auto-suggest governance tweaks

---

## Open Questions

1. **How to handle governance that requires code changes?**
   - Some governance might need new TypeScript logic
   - Database version controls prompts only
   - **Answer:** Keep code-level features in git, prompts in database

2. **Should we version prompt library separately?**
   - prompt-library.ts has hardcoded prompts
   - **Answer:** TBD - depends on how much they change

3. **How long to keep old governance versions?**
   - Database will grow over time
   - **Answer:** Archive after 90 days, keep metadata

4. **Should simulations run automatically?**
   - On every governance change?
   - On nightly schedule?
   - **Answer:** Manual for now, automate in Phase 4

---

## Timeline

### Recommended Schedule

**When to Start:**
- After current governance (Oct 23 fixes) stabilizes
- After Trina validates improvements (1-2 weeks)
- After at least 10-15 new test sessions collected

**Phase 1:** Week 1 (4-6 hours)
- Database setup
- Dynamic governance loading
- Basic testing

**Phase 2:** Week 2 (4-6 hours)
- Simulation engine
- Metrics computation
- Validation

**Phase 3:** Week 3-4 (6-8 hours)
- Admin UI
- Visual replay
- Polish

**Total:** 3-4 weeks (14-20 hours development time)

---

## References

### Related Documents
- `TESTING_DEEP_THINK_WORKFLOW.md` - Current testing process
- `supabase/functions/chat-v2/governance.ts` - Current governance (to be migrated)
- `supabase/functions/chat-v2/index.ts` - Flow engine (to be modified)

### Inspiration
- BeAligned Beta Lite GPT - Gold standard for comparison
- Trina's test sessions - Primary validation data

### Technical References
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- React Native Web: https://necolas.github.io/react-native-web/

---

## Next Steps

**Before Implementation:**
1. ✅ Deploy Oct 23 governance fixes
2. ⏳ Trina validates improvements (1-2 weeks)
3. ⏳ Collect 10-15 new test sessions
4. ⏳ Review and approve this plan

**When Ready to Implement:**
1. Create feature branch: `feature/simulation-engine`
2. Start with Phase 1 (Foundation)
3. Test thoroughly before Phase 2
4. Iterate based on findings

---

**Document Status:** DRAFT - Ready for Review
**Last Updated:** October 23, 2025
**Next Review:** After current governance stabilizes
