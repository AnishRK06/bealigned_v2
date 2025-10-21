# BeAligned Reflection Simulator Guide

## Overview

The Reflection Simulator is an admin-only tool that runs automated full 7-phase reflection conversations to test and validate chat behavior across versions (v2 vs v3).

## Purpose

- **Test Phase 6-7 Enhancements**: Verify three-why recap, invitational language, and co-authoring patterns in v3
- **Compare Versions**: Side-by-side testing of v2 (old) vs v3 (enhanced) behavior
- **Quality Assurance**: Ensure GPT parity and BeH2O alignment across all phases
- **Rapid Iteration**: Test changes without manual conversation execution

## How It Works

1. **Scenario Selection**: Choose from predefined realistic reflection scenarios
2. **Version Selection**: Pick v2 or v3 to test specific implementation
3. **Automated Execution**: The simulator runs through all 7 phases automatically
4. **Session Creation**: Creates real `reflection_sessions` with `TEST:` prefix
5. **Review in App**: Open the session in your chat UI to review full conversation

## Available Scenarios

### 1. Custody & Driving
**Description**: Ex refuses to drive kids, safety concerns
**Phases Covered**: All 7 phases, outward path (co-parent message)
**Key Test Points**:
- Phase 1: Issue naming with triggers
- Phase 2: Layered emotions (disrespect → safety)
- Phase 3: Child-centered why
- Phase 4: Perspective-taking (overwhelmed co-parent)
- Phase 5: Child's experience
- Phase 6: **Invitational options** (v3 only)
- Phase 7: **Co-authoring pattern** (v3 only)

### 2. ADHD Support
**Description**: Co-parent refuses testing while son struggles
**Phases Covered**: All 7 phases, outward path
**Key Test Points**:
- Deeper emotional work (anger → worry)
- Capability and support themes
- Avoiding labels perspective
- School struggle impact
- Testing evaluation request

### 3. Schedule Conflict
**Description**: Pickup time changed without asking
**Phases Covered**: All 7 phases, **inward path** (self-anchor)
**Key Test Points**:
- Boundary and respect themes
- Work coordination empathy
- Predictability for child
- **Inward option** selection
- **Grounding phrase** co-creation (v3)

## How to Use

### Step 1: Access the Simulator

Navigate to the admin section of the app and select **"Simulator"** from the menu.

### Step 2: Configure Test

1. **Select Scenario**: Choose which reflection scenario to run
2. **Select Version**:
   - **v2**: Old system with numbered options and directive language
   - **v3**: Enhanced system with invitational language and co-authoring
3. **Verify Email**: Defaults to `ksmotomann@gmail.com` (can be changed if needed)

### Step 3: Run Simulation

Click **"Run Simulation"**. The simulator will:
- Create a new reflection session
- Execute all 7 phases automatically
- Save messages and conversation traces
- Mark session as complete

### Step 4: Review Results

Two ways to review:

**Option A: In-App Summary**
- View step-by-step breakdown
- See phase transitions
- Check readiness scores
- Review AI response lengths

**Option B: Full Session Review**
- Go to your chat list
- Filter for sessions starting with `TEST:`
- Open the session to see full conversation flow
- Examine phase labels, emoji, and content

## What to Look For

### v2 Behavior (Old System)
- ❌ Numbered options (1, 2, 3)
- ❌ Directive language ("You should...", "First, do X")
- ❌ No three-why recap before Phase 6 options
- ❌ Phase 7 asks questions instead of co-authoring drafts

### v3 Behavior (Enhanced System)

**Phase 6 - Choose Your Path:**
- ✅ **Three-Why Recap**: Uses user's actual phrases from earlier phases
  - "You are carrying [their Phase 3 why]..."
  - "Your co-parent may be holding [their Phase 4 insight]..."
  - "And [child name] needs [their Phase 5 observation]..."
- ✅ **Invitational Language**: "One possibility might be..." not "You should..."
- ✅ **Two Options**: Outward (message) or Inward (anchor), no numbered lists
- ✅ **Lens Tie**: Connects options back to three perspectives
- ✅ **Re-engagement**: "Which feels most aligned?" not directive

**Phase 7 - Integration:**
- ✅ **Readiness Check**: Verifies user's language is available before drafting
- ✅ **Co-Authoring Pattern**: "Here's a first pass using your words: [draft]"
- ✅ **No Templates**: Avoids "I have been reflecting..." intros
- ✅ **Fit-Check**: "Does this sound like you? Softer or stronger?"
- ✅ **Containment**: "You don't have to send this today"

## Technical Details

### Architecture

**Edge Function**: `supabase/functions/simulate-reflection/index.ts`
- Admin-only (requires `ADMIN_EDGE_KEY` header)
- Creates real sessions in `reflection_sessions` table
- Calls appropriate chat function (v2 or v3) for each step
- Saves messages and conversation traces

**Admin UI**: `app/(admin)/simulator.tsx`
- React Native interface for scenario selection
- Calls Edge Function via Supabase client
- Displays real-time results and session links

**Security**:
- Requires `ADMIN_EDGE_KEY` environment variable
- Set via `.env` locally and `supabase secrets` for production
- Unauthorized requests return 401

### Session Naming

All test sessions are prefixed with `TEST:` followed by scenario name:
- `TEST: Custody & Driving`
- `TEST: ADHD Support`
- `TEST: Schedule Conflict`

This makes them easy to identify and filter in your session list.

### Database Impact

- Creates real `reflection_sessions` records
- Inserts all `messages` for user and assistant
- Saves `conversation_traces` with retrieval metadata
- Sessions are marked `is_complete: true` at end

**Note**: Test sessions count toward your database usage. Periodically clean up old TEST sessions if needed.

## Adding New Scenarios

To add a new test scenario, edit `supabase/functions/simulate-reflection/index.ts`:

```typescript
{
  key: "your_scenario_key",
  title: "Your Scenario Name",
  version: 3,
  steps: [
    { user: "Phase 1 input...", expectedPhase: "issue" },
    { user: "Phase 2 input...", expectedPhase: "feelings" },
    { user: "Phase 3 input...", expectedPhase: "why" },
    { user: "Phase 4 input...", expectedPhase: "shoes" },
    { user: "Phase 5 input...", expectedPhase: "options" },
    { user: "Option 1 or Option 2", expectedPhase: "choose" },
    { user: "Phase 7 seed language...", expectedPhase: "message" }
  ],
}
```

Then deploy: `npx supabase functions deploy simulate-reflection`

## Troubleshooting

### "Unauthorized - admin key required"
- Check that `ADMIN_EDGE_KEY` is set in `.env`
- Verify `EXPO_PUBLIC_ADMIN_EDGE_KEY` matches in environment
- Ensure Supabase secret is set: `npx supabase secrets list`

### "User not found for email"
- Verify the email exists in `profiles` table
- Create test user if needed via app registration

### "Phase mismatch" warnings
- Expected if AI doesn't advance as predicted
- Not an error, just indicates different readiness scoring
- Review conversation to see if advancement was appropriate

### Simulation hangs or times out
- Check Supabase Edge Function logs for errors
- Verify chat-v3 Edge Function is deployed and working
- Ensure OpenAI API key is valid

## Best Practices

1. **Run v2 and v3 side-by-side**: Same scenario, different versions for comparison
2. **Review full conversations**: Don't just trust summaries, open sessions in chat UI
3. **Test after major changes**: Run simulator after governance or retrieval updates
4. **Clean up periodically**: Delete old TEST sessions to keep database tidy
5. **Add real-world scenarios**: When you encounter edge cases, codify them as scenarios

## Future Enhancements

Potential improvements to the simulator:

- **GPT Comparison Mode**: Run same scenario against actual BeAligned GPT for diff
- **Automated Assertions**: Flag specific violations (numbered options, templates, etc.)
- **Batch Testing**: Run all scenarios with one click
- **Regression Detection**: Alert when new changes break previous behavior
- **Custom Scenarios**: UI for creating ad-hoc scenarios without code changes

---

## Quick Start

```bash
# 1. Navigate to admin section
# 2. Select "Simulator"
# 3. Choose scenario: "Custody & Driving"
# 4. Select version: v3
# 5. Click "Run Simulation"
# 6. Review results in session list (filter: "TEST:")
```

That's it! You now have automated Phase 1-7 testing to validate your v3 enhancements. 🎉
