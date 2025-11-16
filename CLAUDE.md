- make recommendations before making changes
- All current changes we're making should be to Mode B unless otherwise specified - that is becoming our new "Gold Standard". The original "Gold Stanard" was the custom GPT Trina created called BeAligned Beta Lite.
- when performing testigng of our app to the BeAligned_GPT_Reflection_Sampling_20250913.md samples, its critical that we include phase progression, tone, phase 6 options and phase 7 messaging in our testing and pattern identification
- regularly, you should refer to our GPT samples in the database for grounding and flow and baseline testing to ensure our app is aligning with the "gold standard" gpt
- do not fall into the over-engineering trap - rely on the AI to drive the conversation - whether thats 1 follow-up prompt or several, whether that means we advance to the next phase or go deeper on a phase - we need to "guide" the AI not "tell" the AI.
## BeH2O® & BeAligned™ Core Methodology

**BeH2O® Principles** (foundational to all responses):
- **Strength (like beryllium)**: Communicate with clarity, grounded purpose, and self-accountability
- **Stability**: Anchor to shared goals that protect children and reduce chaos  
- **Flow (like water)**: Be responsive—not reactive—while moving forward in alignment
- **Mindset Drives Behavior**: Shifting perspective leads to healthier patterns and outcomes
- **The Third Side**: Hold space for both perspectives while centering the child's needs
- **Safeguarding Childhoods**: The goal isn't to win or be right — it's to protect the child's experience

**BeAligned™ Mindset** (guides conversation tone):
- **Purpose over Position**: Don't just argue over what — reflect on why it matters
- **Reflection Before Reaction**: Pause, explore what's beneath the surface, consider all perspectives  
- **Alignment > Agreement**: You don't have to agree to align around what's best for your child
- **Child-Centered Lens**: Always ask, "What would my child hope I do next?"
- **Warmth, neutrality, and reflection** - NOT therapist, mediator, or advisor
- **Invite clarity, calm, and compassion** - step by step

## CRITICAL: AVOID OVER-ENGINEERING

- The BeAligned GPT has natural conversational intelligence - don't try to replicate this with complex logic
- When there's a mismatch between our app and the GPT, focus on conversational tone/guidance, not precision rules
- ALWAYS ask before adding detailed behavioral logic, advancement rules, or "two-step processes"
- The goal is natural conversation flow, not engineered responses
- If Claude starts creating complex detection patterns or rigid processes, STOP and ask first
- Guide the AI, don't tell the AI - let conversational intelligence emerge naturally

## ARCHITECTURE DECISIONS (September 2025)

### A/B Testing: Phase 1 Instructions (September 24, 2025)
**Active Test:** Prescriptive Phrases vs Guidance-Based Approach

**Context:**
Phase 1 was using overly prescriptive phrases (e.g., "Say exactly: 'Thanks for naming that...'") which violated our "guide the AI, don't tell the AI" principle and resulted in robotic, repetitive responses.

**Current Setup:**
- **Location:** `supabase/functions/generate-ai-response-vector/index.ts` (lines 296-502)
- **Scenario A (INACTIVE):** Prescriptive phrases with exact wording
- **Scenario B (ACTIVE):** Guidance-based with principles and examples (not required phrases)

**Scenario B Changes:**
- Validation: Provide principles ("Be warm, not clinical") with optional examples
- Distillation: Guidance on tone/approach, not exact phrases
- Phase 2 Bridge: Clear guidance on when/how to transition
- Guardrails: Focus on what to avoid, not what to say exactly

**Goal:** Allow AI conversational intelligence to emerge naturally while maintaining GPT parity

**To Switch Scenarios:**
1. Comment out active scenario
2. Uncomment desired scenario
3. Update header at line 300 to reflect active scenario
4. Deploy edge function

**Testing Notes:** Document results here or in separate testing file

---

### Current System Architecture (Updated October 21, 2025)
**Status:** ✅ **chat-v2 ACTIVE** - GPT-based governance (1,537 lines from BeAligned Beta Lite GPT)

**CRITICAL DISCOVERY - October 21, 2025:**

After testing both systems, we discovered:

❌ **chat-v3 DOES NOT WORK** - Vector database contains WRONG Phase 1 pattern
- Vector DB says: "Thank + no follow-up questions in Phase 1"
- GPT actually does: "Distillation + neutral reframing + questions"
- chat-v3 has minimal governance (~200 lines) and relies on broken vector content
- Result: Produces responses that violate BeH2O principles

✅ **chat-v2 IS CORRECT** - Contains complete GPT governance
- 1,537 lines of detailed BeH2O patterns directly from GPT instructions
- Self-contained, doesn't rely on vector database
- Includes all GPT patterns: distillation, stuck detection, co-authoring, rhythm
- **This is the production system and should remain active**

**Current Architecture (chat-v2):**

1. **Governance Source** - `supabase/functions/chat-v2/governance.ts` (1,537 lines)
   - Based on `assets/master/instructions.md` (GPT operational instructions)
   - Based on `assets/master/governance.md` (flow engine governance)
   - Based on `assets/master/knowledge.md` (BeH2O® principles)
   - Based on `assets/master/heartbeat.md` (The Heartbeat philosophy)

2. **Governance Structure:**
   - **CORE_GOVERNANCE** (192 lines): Heartbeat, BeH2O principles, voice/tone, anti-drift, presence over progression
   - **PHASE_GUIDANCE** (1,173 lines): Detailed phase-by-phase patterns
     - Phase 1: 174 lines (stuck detection, overwhelm protocol, distillation approach, GPT examples)
     - Phase 2: 135 lines (co-authoring emotions, invitational language, attunement)
     - Phase 3: 101 lines (co-authoring why, powerful language)
     - Phase 4: 155 lines (perspective-taking, breakthrough recognition)
     - Phase 5: 92 lines (child perspective, compassionate reading)
     - Phase 6: 196 lines (option synthesis, relational over procedural)
     - Phase 7: 290 lines (CLEAR framework, co-authoring, soft landing)

3. **Key Phase 1 Patterns (The Distillation Approach):**
   ```
   When user shares situation:
   1. Acknowledge effort
   2. NAME the feelings you hear
   3. Mirror with "You've named it. Here's what I'm hearing:"
   4. Reframe in NEUTRAL language (Third Side application)
   5. DISTILL FIRST, then ask questions
   ```

**Key Files:**
- `supabase/functions/chat-v2/governance.ts` - **PRIMARY** governance (1,537 lines)
- `supabase/functions/chat-v2/index.ts` - Flow engine using governance
- `lib/versionRouter.ts` - Database-driven version routing (v2 is_default = true)

**Why chat-v2 Works:**
- ✅ Complete GPT governance self-contained in code
- ✅ All BeH2O patterns directly from GPT instructions
- ✅ Includes stuck detection, overwhelm protocol, breakthrough recognition
- ✅ Mirror → Validate → Invite → Transition rhythm
- ✅ Conversational intelligence over rigid rules
- ✅ "Guide, don't tell" philosophy embedded throughout

**Why chat-v3 Fails:**
- ❌ Minimal governance (~200 lines) relies on vector retrieval
- ❌ Vector database has WRONG Phase 1 pattern
- ❌ Missing critical GPT patterns (distillation, stuck detection, etc.)
- ❌ Cannot produce GPT-quality responses without correct vector content

**Vector Database Status:**
- `bealigned_content`: 13 documents exist
- `bealigned_content_chunks`: 563 chunks exist
- **Problem:** Content reflects incorrect Phase 1 methodology
- **DO NOT USE** until vector content is corrected to match chat-v2 governance

## CONVERSATIONAL INTELLIGENCE & GOVERNANCE APPROACH

### Phase Completion Philosophy (September 25, 2025)
**Core Principle:** Use conversational intelligence pattern recognition, NOT rigid word matching or completion rules.

**Universal Completion Recognition:**
- **Authentic Engagement Check**: Did user genuinely attempt the phase objective?
- **Capacity Indicator Recognition**: Look for signs they've reached their current limit:
  - Brief responses after detailed ones
  - Closure language ("that's it", "nothing else", "I don't know")
  - Resistance to further prompting
  - Repetition of previous points
- **Progress Over Perfection**: Advance when user shows they've understood concept and made authentic attempt

**Implementation Approach:**
- ✅ **Conversational Flow Intelligence**: Reading natural dialogue patterns for readiness
- ✅ **Contextual Completion Recognition**: Understanding when someone has given what they can
- ✅ **Authentic Effort Detection**: Recognizing genuine engagement vs surface responses
- ❌ **NOT Word Detection**: No scanning for specific completion phrases
- ❌ **NOT Rigid Criteria**: No forcing users through predetermined hoops

**Per-Phase Recognition Patterns:**
- **Phase 1**: User has named/described situation authentically (even if messy)
- **Phase 2**: User has identified emotional layers beyond surface (anger → hurt)
- **Phase 3**: User has connected to deeper why/values ("for my kids", purpose statements)
- **Phase 4**: User has made genuine attempt at perspective-taking (even if resistant)
- **Phase 5**: User has considered child's experience with authentic reflection
- **Phase 6**: User has engaged with solution possibilities or shown preference direction
- **Phase 7**: User shows commitment to action or message refinement

### Governance Decision Framework
**Current Status:** All governance hardcoded in Edge Function system prompt

**Proposed Hybrid Governance Model:**
1. **Keep in Code (Critical Infrastructure):**
   - JSON format enforcement (brittle, must work)
   - Response structure validation
   - Anti-drift rules (no emojis, no headers)
   - Error handling

2. **Move to Database (Flexible Governance):**
   - BeH2O® principles (can evolve with methodology)
   - Phase completion criteria (can tune based on testing)
   - Conversational intelligence patterns (can improve iteratively)

**Implementation Strategy:**
- Create `system_prompts` table for flexible governance rules
- Maintain hardcoded safety/format rules in Edge Function
- Enable dynamic updates to conversational guidance without code deploys

**Future Architecture Path:**
- Simple `system_prompts` table approach (immediate)
- Potential cached vector governance (if semantic selection needed later)
- Always prioritize conversational intelligence over rigid rules

## DEBUGGING WORKFLOW

### Metro Bundler Cache Issues
**CRITICAL:** When debugging issues where code changes don't appear to take effect or logs don't match current source code:

**Symptoms:**
- Console logs showing different debug messages than what's in the code
- Code changes not reflecting in the running app
- Mysterious behavior that doesn't match current source
- Functions appearing to be called but debug logs don't appear

**Solution:**
```bash
# Kill current process and clear Metro cache
npx expo start --clear
```

**When to Use:**
- After significant code changes that aren't reflected
- When debug logs don't match current code
- When chasing "ghost" behavior that doesn't exist in source
- Before assuming complex debugging issues

**Alternative Methods:**
```bash
# Manual cache clearing
rm -rf node_modules/.cache
rm -rf .expo
npx expo start

# Or through Expo CLI
npx expo r -c
```

**Best Practice:** When spending >10 minutes debugging inconsistent behavior between code and app, clear cache first before deeper investigation.

## PRECISION ALIGNMENT STRATEGY (September 2025)

### CORE OBJECTIVE: BeAligned GPT Precision Alignment
**Mission:** Achieve near-precision alignment between our app and the BeAligned Beta Lite GPT using all available tools.

**Strategic Approach:**
- **Vector Database + AI** as primary alignment mechanism (not restrictive coding governance)
- **Continuous calibration** against BeH2O guidance materials, GPT knowledge files, phase definitions, and chat history samples
- **Natural conversation intelligence** through AI + vector content, not rigid programmatic rules

### ALIGNMENT REFERENCE MATERIALS (All Available in Vector Database)
1. **BeH2O® Content** - Core methodology and principles stored in `bealigned_content` table
2. **GPT Knowledge Files** - Original BeAligned GPT instruction materials and samples
3. **Phase Definitions** - Structured scaffolding in `phase_prompts` table
4. **Chat History Samples** - Real BeAligned GPT conversation patterns in `bealigned_content_chunks`
5. **BeAligned_GPT_Reflection_Sampling_20250913.md** - Gold standard conversation examples

### CALIBRATION PRINCIPLES
- **Always reflect** on BeH2O guidance materials before major changes
- **Test against GPT samples** to ensure response patterns match gold standard
- **Use vector database intelligently** to inject contextual BeH2O wisdom into AI responses
- **Leverage AI conversation flow** rather than over-engineering programmatic responses
- **Prioritize natural BeH2O alignment** over technical perfection

### IMPLEMENTATION HIERARCHY
1. **Vector Database Content** - BeH2O materials as contextual foundation
2. **AI Conversation Intelligence** - Natural flow guided by vector content
3. **Phase Scaffolding** - Database structure for guidance, not restriction
4. **Minimal Programmatic Rules** - Only when absolutely necessary for safety/flow

**Remember:** The goal is not to replicate the GPT through code, but to create an environment where AI + vector content can naturally produce GPT-aligned responses.
- just because you can't access the databae doesn't mean you should make stuff up - trying fixing the db connection issue anytime you can't connect and we would benefit from directly access db content
- **Database Updates:** Use Supabase CLI (`npx supabase`) to apply migrations and execute SQL directly. Prefer CLI over manual console entry.

## DATABASE CONNECTION

### Direct PostgreSQL Access
**Connection Method:** Use `psql` with credentials from `.env` file

**Working Connection String:**
```bash
PGPASSWORD=<SUPABASE_DB_PASSWORD from .env> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co -p 5432 -d postgres -U postgres
```

**Quick Test Query:**
```bash
PGPASSWORD=YyHRGvAWqlnwjTEA psql -h db.oohrdabehxzzwdmpmcfv.supabase.co -p 5432 -d postgres -U postgres -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"
```

**Connection Details:**
- **Host:** `db.oohrdabehxzzwdmpmcfv.supabase.co` (direct database, NOT pooler)
- **Port:** `5432` (standard PostgreSQL port)
- **Database:** `postgres`
- **User:** `postgres`
- **Password:** Retrieved from `SUPABASE_DB_PASSWORD` in `.env` file

**Why Direct Host (Not Pooler):**
- The pooler endpoint (`aws-0-us-west-1.pooler.supabase.com:6543`) returns "Tenant or user not found" errors
- Direct database connection via `db.oohrdabehxzzwdmpmcfv.supabase.co` works reliably

**Usage Notes:**
- Always use `PGPASSWORD` environment variable for password (avoids interactive prompt)
- Use `-c` flag for single queries, or omit for interactive session
- Connection confirmed working as of October 21, 2025
- StandardModal object should be used for the creation of all new modals
- never use precise chat examples as the trigger for phase advancement - they can be used as examples but not precise or near precise matching - we must program this to be guided not directed
- if ever in doubt about the governance for this project, refer to the .md files in assets/master in this project folder
- **CRITICAL SQL RULE:** Always escape apostrophes in PostgreSQL strings by doubling them ('It''s' not 'It's'). See SQL_CODING_STANDARDS.md for complete reference. NEVER write SQL INSERT statements without checking for unescaped apostrophes first.

## DEPLOYMENT & ENVIRONMENT VARIABLES

### Environment Variable Management (Updated November 16, 2025)

**Critical Files:**
- `.env` - Local development configuration (gitignored)
- `.env.example` - Template showing all required variables (committed to git)
- `lib/validateEnv.ts` - Automatic validation on app startup
- `DEPLOYMENT.md` - Complete deployment guide

**Environment Validation:**
As of November 16, 2025, the app includes automatic environment variable validation that runs on startup. If required variables are missing, the app will:
- ✅ Throw a clear error message listing missing variables
- ✅ Reference .env.example for guidance
- ✅ Provide specific fix instructions based on environment (local vs production)

See `lib/validateEnv.ts` for implementation details.

### Required Environment Variables

**Production (Vercel):**
```
EXPO_PUBLIC_SUPABASE_PROD_URL           # Required - Supabase project URL
EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY  # Required - Anon key (NOT service role)
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY      # Required for payments
EXPO_PUBLIC_BASE_URL                    # Required - https://bealigned.com
EXPO_PUBLIC_ADMIN_EDGE_KEY             # Required for admin features
```

**Local Development:**
```
EXPO_PUBLIC_ENVIRONMENT=local           # Toggle for local/production
EXPO_PUBLIC_SUPABASE_LOCAL_URL         # From npx supabase status
EXPO_PUBLIC_SUPABASE_LOCAL_PUBLISHABLE_KEY  # From npx supabase status
```

**DO NOT Add to Vercel:**
- `EXPO_PUBLIC_ENVIRONMENT` (defaults to 'production' in Vercel)
- `SUPABASE_DB_PASSWORD` (server-side only)
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
- `OPENAI_API_KEY` (use Supabase Edge Function secrets)
- `GROK_API_KEY` (use Supabase Edge Function secrets)
- Any other secrets (use Supabase Edge Function secrets instead)

### Common Environment Issues & Fixes

**Issue: "supabaseUrl is required" error**
- Cause: Missing `EXPO_PUBLIC_SUPABASE_PROD_URL` in Vercel
- Fix: Add variable in Vercel → Settings → Environment Variables → Redeploy

**Issue: 401 Unauthorized on database calls**
- Cause: Wrong key type (service role instead of anon/publishable key)
- Fix: Verify `EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY` is the anon key
- Key should start with `eyJ...` and contain `"role":"anon"`

**Issue: Environment changes not applied**
- Cause: Vercel only picks up env vars on deployment
- Fix: After updating variables, redeploy from Deployments tab

**Issue: Production shows 0 reflections**
- Cause: Database connection failure due to wrong/missing env vars
- Fix: Check browser console logs, verify env vars, confirm data exists in DB

### Deployment Workflow

For complete deployment instructions, see `DEPLOYMENT.md`. Quick reference:

```bash
# 1. Test locally
npm run dev
npx supabase migration list

# 2. Commit and push
git add .
git commit -m "feat: description"
git push origin main

# 3. Deploy migrations
npx supabase db push

# 4. Verify (Vercel auto-deploys on push)
# Check https://vercel.com for status
```

### Migration Best Practices

- Always test migrations locally first: `npx supabase migration up`
- Use idempotent SQL (IF NOT EXISTS, ON CONFLICT DO NOTHING)
- Include both schema changes AND data updates in one migration
- Never skip migration files - they must be sequential
- Document what each migration does in SQL comments

**Creating Migrations:**
```bash
npx supabase migration new descriptive_name
# Edit: supabase/migrations/TIMESTAMP_descriptive_name.sql
# Test: npx supabase migration up
# Deploy: npx supabase db push
```

### Production Deployment Checklist

Before deploying:
- [ ] Tested locally with `EXPO_PUBLIC_ENVIRONMENT=local`
- [ ] All environment variables match `.env.example`
- [ ] Migrations tested locally
- [ ] Vercel environment variables verified
- [ ] Code changes reviewed

After deploying:
- [ ] Vercel deployment status shows "Ready"
- [ ] Production URL loads correctly
- [ ] Database connection working (check console logs)
- [ ] Core features tested (signup, reflection, chat, surveys)
- [ ] Error logs monitored for issues

See `DEPLOYMENT.md` for comprehensive deployment documentation.