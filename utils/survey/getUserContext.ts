/**
 * Get User Context for Survey Targeting
 *
 * Retrieves comprehensive user metadata for evaluating survey eligibility
 * against targeting conditions.
 */

import { supabase } from '../../lib/supabase';
import { UserContext } from '../../types/survey';

/**
 * Retrieves user context for survey targeting evaluation
 *
 * @param userId - User ID (optional for anonymous users)
 * @returns UserContext object with all relevant user metadata
 */
export async function getUserContext(userId?: string): Promise<UserContext> {
  // Anonymous user context (website visitors, etc.)
  if (!userId) {
    return {
      user_id: undefined,
      alignment_code: undefined,
      user_type: 'anonymous',
      account_created_at: undefined,
      reflection_count: 0,
      deep_think_count: 0,
      last_login_at: undefined,
      custom_fields: {},
    };
  }

  // Fetch user profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('alignment_code_used, user_type, created_at, updated_at')
    .eq('id', userId)
    .single();

  if (profileError) {
    console.error('Error fetching user profile:', profileError);
    throw new Error(`Failed to fetch user profile: ${profileError.message}`);
  }

  // Fetch reflection count
  const { count: reflectionCount, error: reflectionError } = await supabase
    .from('reflection_sessions')
    .select('*', { count: 'exact', head: true })
    .eq('owner_id', userId)
    .not('completed_at', 'is', null);

  if (reflectionError) {
    console.error('Error fetching reflection count:', reflectionError);
  }

  // Deep Think count - column doesn't exist in reflection_sessions, set to 0
  // TODO: If Deep Think tracking is needed, determine correct column/table
  const deepThinkCount = 0;

  // Fetch last login (from auth metadata or sessions table if available)
  const { data: sessionData, error: sessionError } = await supabase
    .from('reflection_sessions')
    .select('created_at')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (sessionError && sessionError.code !== 'PGRST116') {
    // PGRST116 = no rows returned
    console.error('Error fetching last session:', sessionError);
  }

  const lastLoginAt = sessionData?.created_at || profile.updated_at;

  // Build user context
  const context: UserContext = {
    user_id: userId,
    alignment_code: profile.alignment_code_used || undefined,
    user_type: profile.user_type || 'user',
    account_created_at: profile.created_at,
    reflection_count: reflectionCount || 0,
    deep_think_count: deepThinkCount || 0,
    last_login_at: lastLoginAt,
    custom_fields: {},
  };

  return context;
}

/**
 * Calculate days since a given date
 *
 * @param dateString - ISO date string
 * @returns Number of days since the date
 */
export function daysSince(dateString: string): number {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return diffDays;
}

/**
 * Get user context with computed fields
 *
 * @param userId - User ID (optional for anonymous users)
 * @returns UserContext with additional computed fields
 */
export async function getUserContextWithComputedFields(
  userId?: string
): Promise<UserContext> {
  const context = await getUserContext(userId);

  // Add computed fields
  if (context.account_created_at) {
    (context.custom_fields as any).days_since_signup = daysSince(
      context.account_created_at
    );
  }

  if (context.last_login_at) {
    (context.custom_fields as any).days_since_last_login = daysSince(
      context.last_login_at
    );
  }

  return context;
}
