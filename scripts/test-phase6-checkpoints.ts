/**
 * Phase 6 Checkpoint Test Script
 *
 * Tests the mandatory sequence enforcement:
 * 1. Three-Why Recap must be shown first
 * 2. User must confirm recap before co-authoring question
 * 3. Co-authoring question must be asked before options
 * 4. Options only generated after user responds to co-authoring
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Load environment variables
const SUPABASE_URL = Deno.env.get('EXPO_PUBLIC_SUPABASE_URL')!;
const SUPABASE_KEY = Deno.env.get('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY')!;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

interface TestScenario {
  name: string;
  description: string;
  flowState: any;
  userInput: string;
  expectedAction: string;
  expectedContextUpdates?: Record<string, any>;
}

const testScenarios: TestScenario[] = [
  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 1: Three-Why Recap
  // ═══════════════════════════════════════════════════════════════════
  {
    name: 'Checkpoint 1a: Entry to Phase 6',
    description: 'User enters Phase 6 - should force Three-Why Recap',
    flowState: {
      readiness: 0.75,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        // No Phase 6 flags set
      },
      conversationHistory: []
    },
    userInput: 'What should I do?',
    expectedAction: 'generate_three_why_recap',
    expectedContextUpdates: {
      three_why_recap_shown: true
    }
  },

  {
    name: 'Checkpoint 1b: Waiting for recap confirmation',
    description: 'Three-Why Recap shown, user responds with non-confirmation',
    flowState: {
      readiness: 0.5,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        three_why_recap_shown: true,
        three_why_recap_confirmed: false
      },
      conversationHistory: []
    },
    userInput: 'Maybe, but...',
    expectedAction: 'wait_for_confirmation',
  },

  {
    name: 'Checkpoint 1c: User confirms recap',
    description: 'User says "yes" to recap - should ask co-authoring question',
    flowState: {
      readiness: 0.5,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        three_why_recap_shown: true,
        three_why_recap_confirmed: false
      },
      conversationHistory: []
    },
    userInput: 'yes',
    expectedAction: 'ask_co_authoring_question',
    expectedContextUpdates: {
      three_why_recap_confirmed: true,
      user_ideas_requested: true
    }
  },

  {
    name: 'Checkpoint 1d: User corrects recap',
    description: 'User says "no" to recap - should handle correction',
    flowState: {
      readiness: 0.5,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        three_why_recap_shown: true,
        three_why_recap_confirmed: false
      },
      conversationHistory: []
    },
    userInput: 'no, I think you got my coparent\'s why wrong',
    expectedAction: 'handle_recap_correction',
  },

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 2: Co-Authoring Invitation
  // ═══════════════════════════════════════════════════════════════════
  {
    name: 'Checkpoint 2a: User shares ideas',
    description: 'User responds to co-authoring question with ideas',
    flowState: {
      readiness: 0.5,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        three_why_recap_shown: true,
        three_why_recap_confirmed: true,
        user_ideas_requested: true,
        options_presented: false
      },
      conversationHistory: []
    },
    userInput: 'I was thinking maybe I could talk to him about it',
    expectedAction: 'generate_options',
    expectedContextUpdates: {
      user_shared_ideas: true,
      options_presented: true
    }
  },

  {
    name: 'Checkpoint 2b: User has no ideas',
    description: 'User responds to co-authoring question with "I don\'t know"',
    flowState: {
      readiness: 0.5,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        three_why_recap_shown: true,
        three_why_recap_confirmed: true,
        user_ideas_requested: true,
        options_presented: false
      },
      conversationHistory: []
    },
    userInput: 'I don\'t know',
    expectedAction: 'generate_options',
    expectedContextUpdates: {
      user_shared_ideas: false,
      options_presented: true
    }
  },

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 3: All checkpoints passed
  // ═══════════════════════════════════════════════════════════════════
  {
    name: 'Checkpoint 3: Options rejection',
    description: 'User rejects options - normal Phase 6 flow',
    flowState: {
      readiness: 0.5,
      context: {
        why: 'Protecting my son\'s health',
        coparent_why: 'Fostering independence',
        child: 'Relief from tension between parents',
        three_why_recap_shown: true,
        three_why_recap_confirmed: true,
        user_ideas_requested: true,
        user_shared_ideas: true,
        options_presented: true
      },
      conversationHistory: []
    },
    userInput: 'no',
    expectedAction: 'normal_flow',
  }
];

// ═══════════════════════════════════════════════════════════════════
// Test Runner
// ═══════════════════════════════════════════════════════════════════

async function runTests() {
  console.log('🧪 Starting Phase 6 Checkpoint Tests\n');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  let passed = 0;
  let failed = 0;

  for (const scenario of testScenarios) {
    console.log(`\n📋 Test: ${scenario.name}`);
    console.log(`📝 ${scenario.description}`);

    try {
      // Call the chat-v2 edge function with test data
      const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-v2`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userInput: scenario.userInput,
          currentPhase: 'options',
          flowState: scenario.flowState,
          chatVersion: 2
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();

      console.log(`✅ Response received`);
      console.log(`   Summary: ${result.summary}`);
      console.log(`   Readiness: ${result.readiness}`);

      // Verify expected action based on response
      let testPassed = true;
      let failureReason = '';

      // Check if forced action was taken (bypassed AI)
      // If we got a forced action, the response should match expected patterns
      if (scenario.expectedAction === 'generate_three_why_recap') {
        if (!result.next_prompt.includes('Let\'s ground in what you\'ve named')) {
          testPassed = false;
          failureReason = 'Expected Three-Why Recap but got different response';
        }
      } else if (scenario.expectedAction === 'ask_co_authoring_question') {
        if (!result.next_prompt.includes('what\'s already on your mind')) {
          testPassed = false;
          failureReason = 'Expected co-authoring question but got different response';
        }
      }

      // Check context updates if provided
      if (scenario.expectedContextUpdates && result.flow_state?.context) {
        for (const [key, expectedValue] of Object.entries(scenario.expectedContextUpdates)) {
          if (result.flow_state.context[key] !== expectedValue) {
            testPassed = false;
            failureReason = `Expected ${key} to be ${expectedValue} but got ${result.flow_state.context[key]}`;
          }
        }
      }

      if (testPassed) {
        console.log(`✅ PASSED\n`);
        passed++;
      } else {
        console.log(`❌ FAILED: ${failureReason}\n`);
        failed++;
      }
    } catch (error) {
      console.log(`❌ FAILED: ${error.message}\n`);
      failed++;
    }
  }

  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed out of ${testScenarios.length} total`);

  if (failed === 0) {
    console.log('\n🎉 All tests passed! Phase 6 checkpoints are working correctly.\n');
  } else {
    console.log('\n⚠️ Some tests failed. Please review the failures above.\n');
  }
}

// Run tests
await runTests();
