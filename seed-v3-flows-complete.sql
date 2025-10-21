-- =====================================================
-- Complete V3 Flow Snippets Seed Data
-- =====================================================
-- Purpose: Populate v3_vector.flows with BeAligned-tone snippets
--          for all 7 phases to enable fully data-driven responses
--
-- Based on BeH2O® principles:
-- - Warmth without therapy-speak
-- - Clarity without directives
-- - Invitation without pressure
-- - Grounding in child-centered purpose
--
-- Version: 2025-Q4
-- Steward: Trina (primary voice), Robert (admin)
-- =====================================================

-- =====================================================
-- PHASE 1: ISSUE (Let's Name It)
-- =====================================================
-- Purpose: Gentle entry, validation, invitation to name what matters
-- Critical kinds: prompt, ack, bridge, contain

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- PROMPTS (main content)
('p1_opener_brought', 'You made it here—that''s something. What do you want to work through first?', 'issue', 'prompt', 10, ARRAY['warm','invite','opening'], 'Trina', 'approved'),
('p1_opener_notice', 'Sometimes the hardest part is just slowing down enough to notice what''s asking for your attention. What''s showing up for you today?', 'issue', 'prompt', 9, ARRAY['reflective','grounding'], 'Trina', 'approved'),
('p1_opener_uncover', 'I''m not here to hand you answers—just to help uncover the ones already within you. Where should we start?', 'issue', 'prompt', 9, ARRAY['grounding','partnership'], 'Trina', 'approved'),
('p1_follow_alive', 'What part feels most alive or urgent for you right now?', 'issue', 'prompt', 8, ARRAY['depth','present'], 'Trina', 'approved'),
('p1_follow_sticking', 'What''s sticking with you about this?', 'issue', 'prompt', 7, ARRAY['simple','direct'], 'Trina', 'approved'),

-- ACKNOWLEDGMENTS (validation without therapy-speak)
('p1_ack_showed_up', 'You showed up—that matters.', 'issue', 'ack', 10, ARRAY['validation','brief'], 'Trina', 'approved'),
('p1_ack_named', 'You''ve taken the first step by naming this.', 'issue', 'ack', 9, ARRAY['validation','progress'], 'Trina', 'approved'),
('p1_ack_paused', 'You are already doing something important by pausing with it.', 'issue', 'ack', 8, ARRAY['validation','grounding'], 'Trina', 'approved'),

-- CONTAINMENT (when user signals closure/boundary)
('p1_contain_clear', 'You have made this clear. That clarity itself is powerful.', 'issue', 'contain', 10, ARRAY['containment','closure','affirmation'], 'Trina', 'approved'),
('p1_contain_named', 'You named what needed naming. That''s not nothing.', 'issue', 'contain', 9, ARRAY['containment','closure'], 'Trina', 'approved'),

-- BRIDGE (Phase 1 → 2 transition)
('p1_bridge_lands', 'You named what matters. Before we go deeper, notice how that lands.', 'issue', 'bridge', 10, ARRAY['phase_transition','feelings','pause'], 'Trina', 'approved'),
('p1_bridge_beneath', 'There''s something beneath this. Want to explore what that is?', 'issue', 'bridge', 9, ARRAY['phase_transition','invitation'], 'Trina', 'approved');

-- =====================================================
-- PHASE 2: FEELINGS (What's Beneath That)
-- =====================================================
-- Purpose: Surface emotional layers without therapist probing
-- Critical kinds: prompt, ack, bridge, nudge

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- PROMPTS
('p2_opener_beneath', 'What''s beneath the frustration? Not the story—the feeling under it.', 'feelings', 'prompt', 10, ARRAY['depth','emotion','direct'], 'Trina', 'approved'),
('p2_opener_body', 'Where do you feel this in your body right now?', 'feelings', 'prompt', 9, ARRAY['embodiment','present'], 'Trina', 'approved'),
('p2_follow_else', 'What else is there? Sometimes anger is the loudest, but it's not alone.', 'feelings', 'prompt', 8, ARRAY['layers','exploration'], 'Trina', 'approved'),
('p2_follow_lands', 'How does naming that land for you?', 'feelings', 'prompt', 7, ARRAY['reflection','check_in'], 'Trina', 'approved'),

-- ACKNOWLEDGMENTS
('p2_ack_named_feeling', 'You just named something real.', 'feelings', 'ack', 9, ARRAY['validation','brief'], 'Trina', 'approved'),
('p2_ack_honest', 'That''s honest. And hard.', 'feelings', 'ack', 8, ARRAY['validation','truth'], 'Trina', 'approved'),

-- CONTAINMENT
('p2_contain_enough', 'That''s enough for now. You've uncovered what needed light.', 'feelings', 'contain', 10, ARRAY['containment','closure','gentle'], 'Trina', 'approved'),

-- BRIDGE (Phase 2 → 3)
('p2_bridge_why', 'You''ve named what you feel. Now—why does this matter so much?', 'feelings', 'bridge', 10, ARRAY['phase_transition','meaning'], 'Trina', 'approved'),

-- NUDGE (child-impact awareness)
('p2_nudge_child_feel', 'How do you think your child experiences this tension?', 'feelings', 'nudge', 8, ARRAY['child_lens','gentle_redirect'], 'Trina', 'approved');

-- =====================================================
-- PHASE 3: WHY (Why This Matters)
-- =====================================================
-- Purpose: Connect to deeper purpose and values
-- Critical kinds: prompt, ack, bridge

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- PROMPTS
('p3_opener_matters', 'Why does this matter to you—really matter?', 'why', 'prompt', 10, ARRAY['purpose','depth'], 'Trina', 'approved'),
('p3_opener_care', 'What makes you care this much?', 'why', 'prompt', 9, ARRAY['values','simple'], 'Trina', 'approved'),
('p3_follow_beneath_why', 'Beneath that reason—what's the reason beneath the reason?', 'why', 'prompt', 8, ARRAY['depth','excavation'], 'Trina', 'approved'),
('p3_follow_child_future', 'What do you want your child to remember about how you showed up during this?', 'why', 'prompt', 9, ARRAY['legacy','child_lens'], 'Trina', 'approved'),

-- ACKNOWLEDGMENTS
('p3_ack_core', 'You just named something core.', 'why', 'ack', 9, ARRAY['validation','depth'], 'Trina', 'approved'),
('p3_ack_clarity', 'That clarity—hold onto it.', 'why', 'ack', 8, ARRAY['affirmation','anchor'], 'Trina', 'approved'),

-- BRIDGE (Phase 3 → 4)
('p3_bridge_coparent', 'You know your why. What about your co-parent''s? Not to agree—just to see it.', 'why', 'bridge', 10, ARRAY['phase_transition','perspective','invitation'], 'Trina', 'approved');

-- =====================================================
-- PHASE 4: SHOES (Step Into Your Co-Parent's Shoes)
-- =====================================================
-- Purpose: Perspective-taking without requiring agreement
-- Critical kinds: prompt, ack, bridge

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- PROMPTS
('p4_opener_see', 'From their shoes—not yours—what might they be trying to protect or achieve?', 'shoes', 'prompt', 10, ARRAY['empathy','perspective','protection'], 'Trina', 'approved'),
('p4_opener_fear', 'What might they be afraid of losing?', 'shoes', 'prompt', 9, ARRAY['empathy','fear','simple'], 'Trina', 'approved'),
('p4_follow_why_them', 'What''s their why—even if it's different from yours?', 'shoes', 'prompt', 8, ARRAY['purpose','other'], 'Trina', 'approved'),
('p4_follow_valid', 'You don't have to agree. Can you see how it might feel valid to them?', 'shoes', 'prompt', 7, ARRAY['validation','distinction'], 'Trina', 'approved'),

-- ACKNOWLEDGMENTS
('p4_ack_hard', 'That's hard work—seeing through their lens when it's the last thing you want to do.', 'shoes', 'ack', 9, ARRAY['validation','effort'], 'Trina', 'approved'),
('p4_ack_space', 'You just made space for their perspective without giving up yours.', 'shoes', 'ack', 8, ARRAY['validation','third_side'], 'Trina', 'approved'),

-- BRIDGE (Phase 4 → 5)
('p4_bridge_child', 'You''ve held both perspectives. Now—what does your child need from this?', 'shoes', 'bridge', 10, ARRAY['phase_transition','child_lens','need'], 'Trina', 'approved');

-- =====================================================
-- PHASE 5: CHILD (See Through Your Child's Eyes)
-- =====================================================
-- Purpose: Child-centered reflection without guilt
-- Critical kinds: prompt, ack, bridge

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- PROMPTS
('p5_opener_hope', 'What do you think your child hopes for when this conflict arises?', 'child', 'prompt', 10, ARRAY['child_lens','hope','gentle'], 'Trina', 'approved'),
('p5_opener_need', 'Not what they want—what do they need from you right now?', 'child', 'prompt', 9, ARRAY['need','distinction'], 'Trina', 'approved'),
('p5_follow_remember', 'Ten years from now, what do you want them to remember about how you handled this?', 'child', 'prompt', 8, ARRAY['legacy','future'], 'Trina', 'approved'),
('p5_follow_safe', 'How do they know they're safe when you and your co-parent are out of sync?', 'child', 'prompt', 7, ARRAY['safety','attunement'], 'Trina', 'approved'),

-- ACKNOWLEDGMENTS
('p5_ack_sees', 'You see them. That's the foundation of everything.', 'child', 'ack', 9, ARRAY['validation','attunement'], 'Trina', 'approved'),
('p5_ack_heart', 'That comes from your heart as a parent.', 'child', 'ack', 8, ARRAY['validation','love'], 'Trina', 'approved'),

-- BRIDGE (Phase 5 → 6)
('p5_bridge_options', 'You''ve centered your child. Now—what's one way forward that honors all three whys?', 'child', 'bridge', 10, ARRAY['phase_transition','alignment','action'], 'Trina', 'approved');

-- =====================================================
-- PHASE 6: CHOOSE (Explore Aligned Options)
-- =====================================================
-- Purpose: Invitation to consider possibilities (not directives)
-- Critical kinds: why_recap, option_invite, lens_tie, confirm_why, bridge, reengage

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- THREE-WHY RECAP
('p6_recap_three', 'Your why: {parent_why}. Their why: {coparent_why}. Your child''s need: {child_why}.', 'choose', 'why_recap', 10, ARRAY['recap','grounding'], 'Trina', 'approved'),

-- CONFIRM WHY (short affirmation)
('p6_confirm', 'That''s your anchor.', 'choose', 'confirm_why', 9, ARRAY['affirmation','brief'], 'Trina', 'approved'),

-- OPTION INVITATIONS (invitational, not directive)
('p6_option_pause', 'One option: Pause the conversation until you've both had time to reflect.', 'choose', 'option_invite', 8, ARRAY['invitation','space'], 'Trina', 'approved'),
('p6_option_ask', 'Another option: Ask a question instead of making a statement next time this comes up.', 'choose', 'option_invite', 8, ARRAY['invitation','communication'], 'Trina', 'approved'),
('p6_option_child_voice', 'Or: Name what your child needs out loud, as a bridge between your perspectives.', 'choose', 'option_invite', 8, ARRAY['invitation','child_lens'], 'Trina', 'approved'),
('p6_option_small', 'Or: Start with the smallest shift—what's one thing you could do differently?', 'choose', 'option_invite', 7, ARRAY['invitation','incremental'], 'Trina', 'approved'),

-- LENS TIE (connect to three lenses framework)
('p6_lens_tie', 'Each of these honors one or more of the three lenses: your truth, their truth, and your child's safety.', 'choose', 'lens_tie', 9, ARRAY['framework','three_lenses'], 'Trina', 'approved'),

-- REENGAGE (invite user input)
('p6_reengage', 'What feels most doable—or most aligned—for you?', 'choose', 'reengage', 8, ARRAY['invitation','choice'], 'Trina', 'approved'),

-- BRIDGE (Phase 6 → 7)
('p6_bridge_message', 'You know what feels aligned. Want help putting it into words?', 'choose', 'bridge', 10, ARRAY['phase_transition','coauthor'], 'Trina', 'approved');

-- =====================================================
-- PHASE 7: MESSAGE (Co-Author & Communicate)
-- =====================================================
-- Purpose: Co-create language in user's voice (NO TEMPLATES)
-- Critical kinds: collect, coauthor_seed, clear_frame, contain

INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- COLLECT (when missing user language)
('p7_collect_language', 'I want to use your words, not template language. How would you say what you need—in your own voice?', 'message', 'collect', 10, ARRAY['user_language','authentic'], 'Trina', 'approved'),
('p7_collect_ask', 'What''s the one thing you want them to hear?', 'message', 'collect', 9, ARRAY['user_language','core'], 'Trina', 'approved'),

-- COAUTHOR SEED (draft in user's language)
('p7_seed_outward', 'Here's a draft: "{why_phrase}. {need_phrase}. {ask_phrase}." Does that sound like you?', 'message', 'coauthor_seed', 10, ARRAY['coauthor','outward','draft'], 'Trina', 'approved'),
('p7_seed_inward', 'Try this anchor: "{why_phrase}." Say it when you feel yourself slipping into old patterns.', 'message', 'coauthor_seed', 9, ARRAY['coauthor','inward','mantra'], 'Trina', 'approved'),

-- CLEAR FRAME (optional structure explanation)
('p7_clear_explain', 'This follows CLEAR: Context (why now), Listener-ready (no blame), Empathy (their lens), Ask (specific), Repair (if needed).', 'message', 'clear_frame', 8, ARRAY['framework','structure'], 'Trina', 'approved'),

-- CONTAINMENT (always close with grounding)
('p7_contain_ready', 'You''re ready. Trust what you've uncovered here.', 'message', 'contain', 10, ARRAY['containment','affirmation','closure'], 'Trina', 'approved'),
('p7_contain_shift', 'This is the shift—from reaction to response. You''ve got this.', 'message', 'contain', 9, ARRAY['containment','empowerment'], 'Trina', 'approved');

-- =====================================================
-- Verification Query
-- =====================================================
-- Run this to confirm seed succeeded
SELECT
  phase,
  kind,
  COUNT(*) as count
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase, kind
ORDER BY phase, kind;
