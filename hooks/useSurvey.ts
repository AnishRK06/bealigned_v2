/**
 * useSurvey Hook
 *
 * React hook for managing survey display logic, eligibility checking,
 * and response submission.
 */

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  UseSurveyOptions,
  UseSurveyReturn,
  SurveyTemplate,
  SurveyCampaign,
  SurveyResponseData,
  SurveyDisplayContext,
  UserSnapshot,
} from '../types/survey';
import { checkSurveyEligibility } from '../utils/survey/checkSurveyEligibility';
import { getUserContextWithComputedFields } from '../utils/survey/getUserContext';

/**
 * Hook for managing survey display and submission
 *
 * @param options - Configuration options (optional)
 * @returns Survey state and actions
 */
export function useSurvey(options?: UseSurveyOptions): UseSurveyReturn {
  const {
    trigger_location,
    context_type,
    context_id,
    auto_check = true,
  } = options || {};

  // State
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEligible, setIsEligible] = useState(false);
  const [survey, setSurvey] = useState<SurveyTemplate | null>(null);
  const [campaign, setCampaign] = useState<SurveyCampaign | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [responseId, setResponseId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Get user on mount
  useEffect(() => {
    const getUser = async () => {
      try {
        const { data: { user: currentUser }, error } = await supabase.auth.getUser();
        if (error) {
          console.error('[Survey] Error fetching user:', error);
          return;
        }
        if (currentUser) {
          setUser({ id: currentUser.id });
        }
      } catch (err) {
        console.error('[Survey] Failed to get user:', err);
      }
    };
    getUser();
  }, []);

  /**
   * Check if user is eligible to see a survey
   */
  const checkEligibility = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const displayContext: SurveyDisplayContext = {
        trigger_location,
        context_type,
        context_id,
      };

      const result = await checkSurveyEligibility(
        user?.id,
        displayContext
      );

      setIsEligible(result.eligible);

      if (result.eligible && result.campaign && result.template) {
        setCampaign(result.campaign);
        setSurvey(result.template);
      } else {
        setCampaign(null);
        setSurvey(null);
      }

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      setIsEligible(false);
      setSurvey(null);
      setCampaign(null);

      return {
        eligible: false,
        reason: errorMessage,
      };
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, trigger_location, context_type, context_id]);

  /**
   * Start a survey response (creates database record)
   * @param providedSurvey - Optional survey template (uses hook state if not provided)
   * @param providedCampaign - Optional campaign (uses hook state if not provided)
   */
  const startSurvey = useCallback(async (
    providedSurvey?: SurveyTemplate,
    providedCampaign?: SurveyCampaign
  ): Promise<string> => {
    const surveyToUse = providedSurvey || survey;
    const campaignToUse = providedCampaign || campaign;

    if (!surveyToUse || !campaignToUse) {
      throw new Error('No survey available to start');
    }

    try {
      // Validate that we have required context (for debugging)
      if (trigger_location === undefined || context_type === undefined) {
        console.warn('[Survey] startSurvey called without trigger_location or context_type - this may cause issues');
      }

      // Get user snapshot for analytics
      let userSnapshot: UserSnapshot | undefined;
      if (user?.id) {
        const userContext = await getUserContextWithComputedFields(user.id);
        userSnapshot = {
          alignment_code: userContext.alignment_code,
          user_type: userContext.user_type,
          days_since_signup: userContext.custom_fields?.days_since_signup,
          reflection_count: userContext.reflection_count,
          deep_think_count: userContext.deep_think_count,
          last_login_at: userContext.last_login_at,
        };
      }

      // Create response record
      const { data, error: insertError } = await supabase
        .from('survey_responses')
        .insert({
          survey_template_id: surveyToUse.id,
          survey_campaign_id: campaignToUse.id,
          user_id: user?.id || null,
          trigger_location,
          context_type,
          context_id,
          user_snapshot: userSnapshot,
          responses: {},
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (insertError) {
        throw new Error(`Failed to start survey: ${insertError.message}`);
      }

      const newResponseId = data.id;
      setResponseId(newResponseId);

      // Update user survey history (increment shown count)
      if (user?.id) {
        await updateSurveyHistory('shown');
      }

      return newResponseId;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    }
  }, [survey, campaign, user?.id, trigger_location, context_type, context_id]);

  /**
   * Submit survey responses
   */
  const submitResponse = useCallback(
    async (responses: SurveyResponseData) => {
      if (!responseId) {
        throw new Error('No active survey response');
      }

      setIsSubmitting(true);
      setSubmitError(null);

      try {
        console.log('[Survey] Submitting response:', responseId);
        console.log('[Survey] Response data:', JSON.stringify(responses, null, 2));

        // Update response with completed data
        const { data, error: updateError } = await supabase
          .from('survey_responses')
          .update({
            responses,
            completed_at: new Date().toISOString(),
          })
          .eq('id', responseId)
          .select();

        if (updateError) {
          console.error('[Survey] Update error:', updateError);
          throw new Error(`Failed to submit survey: ${updateError.message}`);
        }

        // Verify row was actually updated (catches RLS policy blocks)
        if (!data || data.length === 0) {
          console.error('[Survey] No rows updated - possible RLS policy issue');
          throw new Error('Survey update was blocked. Please ensure you have permission to update this response.');
        }

        console.log('[Survey] Update successful:', data);

        // Update user survey history (increment completed count)
        if (user?.id) {
          await updateSurveyHistory('completed');
        }

        // Clear survey state after successful submission
        setIsEligible(false);
        setSurvey(null);
        setCampaign(null);
        setResponseId(null);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        console.error('[Survey] Submission failed:', errorMessage);
        setSubmitError(errorMessage);
        throw err;
      } finally {
        setIsSubmitting(false);
      }
    },
    [responseId, user?.id]
  );

  /**
   * Dismiss survey without submitting
   */
  const dismissSurvey = useCallback(() => {
    setIsEligible(false);
    setSurvey(null);
    setCampaign(null);
    setResponseId(null);
    setError(null);
    setSubmitError(null);
  }, []);

  /**
   * Update user survey history
   */
  const updateSurveyHistory = async (action: 'shown' | 'completed') => {
    if (!user?.id || !campaign) return;

    try {
      // Check if history record exists
      const { data: existingHistory, error: fetchError } = await supabase
        .from('user_survey_history')
        .select('*')
        .eq('user_id', user.id)
        .eq('survey_campaign_id', campaign.id)
        .eq('trigger_location', trigger_location)
        .maybeSingle();

      if (fetchError) {
        console.error('Error fetching survey history:', fetchError);
        return;
      }

      const now = new Date().toISOString();

      if (existingHistory) {
        // Update existing history
        const updates: any = {
          updated_at: now,
        };

        if (action === 'shown') {
          updates.total_times_shown = (existingHistory.total_times_shown || 0) + 1;
          updates.last_shown_at = now;
          if (!existingHistory.first_shown_at) {
            updates.first_shown_at = now;
          }
        } else if (action === 'completed') {
          updates.total_times_completed = (existingHistory.total_times_completed || 0) + 1;
          updates.last_completed_at = now;
        }

        const { error: updateError } = await supabase
          .from('user_survey_history')
          .update(updates)
          .eq('id', existingHistory.id);

        if (updateError) {
          console.error('Error updating survey history:', updateError);
        }
      } else {
        // Create new history record
        const { error: insertError } = await supabase
          .from('user_survey_history')
          .insert({
            user_id: user.id,
            survey_campaign_id: campaign.id,
            trigger_location,
            context_type,
            total_times_shown: action === 'shown' ? 1 : 0,
            total_times_completed: action === 'completed' ? 1 : 0,
            first_shown_at: action === 'shown' ? now : null,
            last_shown_at: action === 'shown' ? now : null,
            last_completed_at: action === 'completed' ? now : null,
          });

        if (insertError) {
          console.error('Error creating survey history:', insertError);
        }
      }
    } catch (err) {
      console.error('Error updating survey history:', err);
    }
  };

  // Auto-check eligibility on mount if enabled
  useEffect(() => {
    if (auto_check) {
      checkEligibility();
    }
  }, [auto_check, checkEligibility]);

  return {
    // State
    isLoading,
    isEligible,
    survey,
    campaign,
    error,

    // Actions
    checkEligibility,
    startSurvey,
    submitResponse,
    dismissSurvey,

    // Response state
    responseId,
    isSubmitting,
    submitError,
  };
}
