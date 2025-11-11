/**
 * Survey Eligibility Checker
 *
 * Main orchestration function that determines if a user should see a survey
 * based on targeting, cadence, and campaign rules.
 */

import { supabase } from '../../lib/supabase';
import {
  SurveyEligibilityResult,
  SurveyDisplayContext,
  TriggerLocation,
  SurveyCampaign,
  SurveyTemplate,
  UserSurveyHistory,
} from '../../types/survey';
import { getUserContextWithComputedFields } from './getUserContext';
import { evaluateTargetSegments } from './targetSegmentEvaluator';
import { evaluateCadence } from './cadenceEvaluator';

/**
 * Check if a user is eligible to see a survey at a given trigger location
 *
 * @param userId - User ID (optional for anonymous users)
 * @param displayContext - Where and when the survey might be shown
 * @returns SurveyEligibilityResult with campaign and template if eligible
 */
export async function checkSurveyEligibility(
  userId: string | undefined,
  displayContext: SurveyDisplayContext
): Promise<SurveyEligibilityResult> {
  try {
    // Step 1: Get user context for targeting evaluation
    const userContext = await getUserContextWithComputedFields(userId);

    // Step 2: Find active campaigns for this trigger location
    const { data: campaigns, error: campaignError } = await supabase
      .from('survey_campaigns')
      .select('*')
      .eq('is_active', true)
      .contains('trigger_locations', [displayContext.trigger_location])
      .order('priority', { ascending: false });

    if (campaignError) {
      console.error('Error fetching campaigns:', campaignError);
      return {
        eligible: false,
        reason: 'Failed to fetch campaigns',
      };
    }

    if (!campaigns || campaigns.length === 0) {
      return {
        eligible: false,
        reason: 'No active campaigns for this trigger location',
      };
    }

    // Step 3: Filter campaigns by date range
    const now = new Date();
    const activeCampaigns = campaigns.filter((campaign) => {
      const startsAt = campaign.starts_at ? new Date(campaign.starts_at) : null;
      const endsAt = campaign.ends_at ? new Date(campaign.ends_at) : null;

      if (startsAt && now < startsAt) return false;
      if (endsAt && now > endsAt) return false;

      return true;
    });

    if (activeCampaigns.length === 0) {
      return {
        eligible: false,
        reason: 'No campaigns active in current date range',
      };
    }

    // Step 4: Evaluate each campaign (highest priority first)
    for (const campaign of activeCampaigns) {
      const eligibility = await evaluateCampaign(
        campaign,
        userContext,
        displayContext,
        userId
      );

      if (eligibility.eligible) {
        return eligibility;
      }
    }

    // No eligible campaigns found
    return {
      eligible: false,
      reason: 'User does not match any campaign criteria',
    };
  } catch (error) {
    console.error('Error checking survey eligibility:', error);
    return {
      eligible: false,
      reason: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Evaluate a single campaign for eligibility
 */
async function evaluateCampaign(
  campaign: SurveyCampaign,
  userContext: any,
  displayContext: SurveyDisplayContext,
  userId?: string
): Promise<SurveyEligibilityResult> {
  // Step 1: Check targeting
  const matchesTarget = evaluateTargetSegments(
    userContext,
    campaign.target_segments
  );

  console.log(`[Survey] Campaign "${campaign.name}" targeting check:`, {
    matchesTarget,
    userAlignmentCode: userContext.alignment_code,
    campaignTargets: campaign.target_segments,
  });

  if (!matchesTarget) {
    console.log(`[Survey] Not eligible: User does not match target segments`);
    return {
      eligible: false,
      reason: 'User does not match target segments',
    };
  }

  // Step 2: Get user survey history for this campaign
  let history: UserSurveyHistory | null = null;

  if (userId) {
    const { data: historyData, error: historyError } = await supabase
      .from('user_survey_history')
      .select('*')
      .eq('user_id', userId)
      .eq('survey_campaign_id', campaign.id)
      .eq('trigger_location', displayContext.trigger_location)
      .single();

    if (historyError && historyError.code !== 'PGRST116') {
      // PGRST116 = no rows (first time)
      console.error('Error fetching survey history:', historyError);
    } else {
      history = historyData;
    }
  }

  // Step 3: Check cadence rules
  const matchesCadence = evaluateCadence(
    campaign.cadence_rules,
    history,
    displayContext
  );

  console.log(`[Survey] Campaign "${campaign.name}" cadence check:`, {
    matchesCadence,
    occurrenceCount: displayContext.context_occurrence_count,
    cadenceRules: campaign.cadence_rules,
    history: history ? {
      total_times_shown: history.total_times_shown,
      total_times_completed: history.total_times_completed,
      last_shown_at: history.last_shown_at,
    } : null,
  });

  if (!matchesCadence) {
    console.log(`[Survey] Not eligible: Cadence rules not met`);
    return {
      eligible: false,
      reason: 'Cadence rules not met',
    };
  }

  // Step 4: Fetch survey template
  const { data: template, error: templateError } = await supabase
    .from('survey_templates')
    .select('*')
    .eq('id', campaign.survey_template_id)
    .eq('is_active', true)
    .single();

  if (templateError || !template) {
    console.error('Error fetching survey template:', templateError);
    return {
      eligible: false,
      reason: 'Survey template not found or inactive',
    };
  }

  // Step 5: Check authentication requirement
  if (template.requires_auth && !userId) {
    return {
      eligible: false,
      reason: 'Survey requires authentication',
    };
  }

  // All checks passed!
  console.log(`[Survey] ✅ User eligible for survey "${campaign.name}"`);
  return {
    eligible: true,
    campaign,
    template,
  };
}

/**
 * Helper: Get occurrence count for a user at a trigger location
 *
 * @param userId - User ID
 * @param triggerLocation - The trigger location
 * @param contextType - The context type (e.g., 'reflection', 'deep_think')
 * @returns The occurrence count
 */
export async function getOccurrenceCount(
  userId: string,
  triggerLocation: TriggerLocation,
  contextType?: string
): Promise<number> {
  if (!contextType) {
    return 0;
  }

  // Count based on context type
  let tableName: string;
  let filterColumn: string;

  if (contextType === 'reflection') {
    // Count COMPLETED reflections only
    const { count, error } = await supabase
      .from('reflection_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', userId)
      .eq('status', 'completed')
      .not('completed_at', 'is', null);

    if (error) {
      console.error('Error counting reflection occurrences:', error);
      return 0;
    }

    const occurrenceCount = count || 0;
    console.log(`[Survey] User ${userId} has ${occurrenceCount} completed reflections`);
    return occurrenceCount;
  } else if (contextType === 'deep_think') {
    // Count reflections where deep_think_requested = true
    const { count, error } = await supabase
      .from('reflection_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', userId)
      .eq('deep_think_requested', true);

    if (error) {
      console.error('Error counting Deep Think occurrences:', error);
      return 0;
    }

    const occurrenceCount = count || 0;
    console.log(`[Survey] User ${userId} has ${occurrenceCount} Deep Think invocations`);
    return occurrenceCount;
  } else {
    // Unknown context type
    console.warn(`[Survey] Unknown context type: ${contextType}`);
    return 0;
  }
}

/**
 * Helper: Build display context for reflection completion
 */
export async function buildReflectionDisplayContext(
  userId: string,
  sessionId: string
): Promise<SurveyDisplayContext> {
  const occurrenceCount = await getOccurrenceCount(
    userId,
    'reflection_complete',
    'reflection'
  );

  return {
    trigger_location: 'reflection_complete',
    context_type: 'reflection',
    context_id: sessionId,
    context_occurrence_count: occurrenceCount,
  };
}

/**
 * Helper: Build display context for Deep Think invocation
 */
export async function buildDeepThinkDisplayContext(
  userId: string,
  sessionId: string
): Promise<SurveyDisplayContext> {
  const occurrenceCount = await getOccurrenceCount(
    userId,
    'deep_think_invoked',
    'deep_think'
  );

  return {
    trigger_location: 'deep_think_invoked',
    context_type: 'deep_think',
    context_id: sessionId,
    context_occurrence_count: occurrenceCount,
  };
}
