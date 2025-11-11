/**
 * Cadence Evaluator
 *
 * Evaluates whether a survey should be shown based on cadence rules
 * and user survey history.
 */

import {
  CadenceRules,
  UserSurveyHistory,
  SurveyDisplayContext,
} from '../../types/survey';

/**
 * Evaluates whether a survey should be shown based on cadence rules
 *
 * @param cadenceRules - The cadence configuration from the campaign
 * @param history - The user's history with this campaign (may be null for first time)
 * @param context - The current display context (trigger location, occurrence count, etc.)
 * @returns true if survey should be shown, false otherwise
 */
export function evaluateCadence(
  cadenceRules: CadenceRules,
  history: UserSurveyHistory | null,
  context: SurveyDisplayContext
): boolean {
  switch (cadenceRules.type) {
    case 'occurrence_based':
      return evaluateOccurrenceBased(cadenceRules, history, context);

    case 'time_based':
      return evaluateTimeBased(cadenceRules, history);

    case 'one_time':
      return evaluateOneTime(cadenceRules, history);

    case 'lifecycle':
      return evaluateLifecycle(cadenceRules, context);

    case 'recurring':
      return evaluateRecurring(cadenceRules, history);

    default:
      console.warn(`Unknown cadence type: ${(cadenceRules as any).type}`);
      return false;
  }
}

/**
 * Occurrence-based cadence: Show on specific occurrences
 * Example: 1st, 3rd, 5th, 10th reflection
 */
function evaluateOccurrenceBased(
  rules: Extract<CadenceRules, { type: 'occurrence_based' }>,
  history: UserSurveyHistory | null,
  context: SurveyDisplayContext
): boolean {
  const { occurrences } = rules;
  const { context_occurrence_count } = context;

  // Need occurrence count to evaluate
  if (context_occurrence_count === undefined) {
    console.warn('Occurrence-based cadence requires context_occurrence_count');
    return false;
  }

  // Check if this occurrence matches the list
  const shouldShow = occurrences.includes(context_occurrence_count);

  // If we've already shown this survey at this occurrence, don't show again
  if (history && history.context_occurrence_count === context_occurrence_count) {
    return false;
  }

  return shouldShow;
}

/**
 * Time-based cadence: Show after time intervals
 * Example: 7 days, 30 days, 90 days after account creation
 */
function evaluateTimeBased(
  rules: Extract<CadenceRules, { type: 'time_based' }>,
  history: UserSurveyHistory | null
): boolean {
  const { intervals } = rules;

  // If never shown before, show on first interval
  if (!history || !history.last_shown_at) {
    return true;
  }

  const lastShownAt = new Date(history.last_shown_at);
  const now = new Date();
  const timeSinceLastShown = now.getTime() - lastShownAt.getTime();

  // Find next interval to show
  const nextIntervalIndex = history.total_times_shown;

  if (nextIntervalIndex >= intervals.length) {
    // Already shown for all intervals
    return false;
  }

  const nextInterval = intervals[nextIntervalIndex];
  const intervalMs = convertToMilliseconds(nextInterval.value, nextInterval.unit);

  return timeSinceLastShown >= intervalMs;
}

/**
 * One-time cadence: Show only once
 */
function evaluateOneTime(
  rules: Extract<CadenceRules, { type: 'one_time' }>,
  history: UserSurveyHistory | null
): boolean {
  const { on_first_trigger_only } = rules;

  if (!history) {
    // Never shown before
    return true;
  }

  if (on_first_trigger_only) {
    // Only show if never shown before at this trigger location
    return history.total_times_shown === 0;
  } else {
    // Show once ever, regardless of completion
    return history.total_times_completed === 0;
  }
}

/**
 * Lifecycle cadence: Show at specific lifecycle events
 * Example: first_login, first_reflection_complete
 */
function evaluateLifecycle(
  rules: Extract<CadenceRules, { type: 'lifecycle' }>,
  context: SurveyDisplayContext
): boolean {
  const { events } = rules;
  const { context_type, context_occurrence_count } = context;

  // Map context to lifecycle events
  const lifecycleEvent = mapContextToLifecycleEvent(
    context_type,
    context_occurrence_count
  );

  if (!lifecycleEvent) {
    return false;
  }

  return events.includes(lifecycleEvent);
}

/**
 * Recurring cadence: Show repeatedly with cooldown period
 * Example: Show every 30 days, max 3 times
 */
function evaluateRecurring(
  rules: Extract<CadenceRules, { type: 'recurring' }>,
  history: UserSurveyHistory | null
): boolean {
  const { cooldown, max_times } = rules;

  // Check max times limit
  if (max_times && history && history.total_times_shown >= max_times) {
    return false;
  }

  // If never shown, show now
  if (!history || !history.last_shown_at) {
    return true;
  }

  // Check cooldown period
  const lastShownAt = new Date(history.last_shown_at);
  const now = new Date();
  const timeSinceLastShown = now.getTime() - lastShownAt.getTime();
  const cooldownMs = convertToMilliseconds(cooldown.value, cooldown.unit);

  return timeSinceLastShown >= cooldownMs;
}

/**
 * Helper: Convert time value and unit to milliseconds
 */
function convertToMilliseconds(
  value: number,
  unit: 'minutes' | 'hours' | 'days' | 'weeks' | 'months'
): number {
  const MS_PER_MINUTE = 60 * 1000;
  const MS_PER_HOUR = 60 * MS_PER_MINUTE;
  const MS_PER_DAY = 24 * MS_PER_HOUR;
  const MS_PER_WEEK = 7 * MS_PER_DAY;
  const MS_PER_MONTH = 30 * MS_PER_DAY; // Approximate

  switch (unit) {
    case 'minutes':
      return value * MS_PER_MINUTE;
    case 'hours':
      return value * MS_PER_HOUR;
    case 'days':
      return value * MS_PER_DAY;
    case 'weeks':
      return value * MS_PER_WEEK;
    case 'months':
      return value * MS_PER_MONTH;
    default:
      return 0;
  }
}

/**
 * Helper: Map context to lifecycle event
 */
function mapContextToLifecycleEvent(
  contextType?: string,
  occurrenceCount?: number
): 'first_login' | 'first_reflection_complete' | 'first_deep_think' | 'account_anniversary' | null {
  if (!contextType) return null;

  if (contextType === 'reflection' && occurrenceCount === 1) {
    return 'first_reflection_complete';
  }

  if (contextType === 'deep_think' && occurrenceCount === 1) {
    return 'first_deep_think';
  }

  if (contextType === 'login' && occurrenceCount === 1) {
    return 'first_login';
  }

  if (contextType === 'account_anniversary') {
    return 'account_anniversary';
  }

  return null;
}

/**
 * Example cadence configurations
 */
export function exampleCadenceConfigurations() {
  // Example 1: Show on 1st, 3rd, 5th, and 10th reflections
  const occurrenceBased: Extract<CadenceRules, { type: 'occurrence_based' }> = {
    type: 'occurrence_based',
    occurrences: [1, 3, 5, 10],
  };

  // Example 2: Show after 7 days, then 30 days, then 90 days
  const timeBased: Extract<CadenceRules, { type: 'time_based' }> = {
    type: 'time_based',
    intervals: [
      { value: 7, unit: 'days' },
      { value: 30, unit: 'days' },
      { value: 90, unit: 'days' },
    ],
  };

  // Example 3: Show once on first reflection complete
  const oneTime: Extract<CadenceRules, { type: 'one_time' }> = {
    type: 'one_time',
    on_first_trigger_only: true,
  };

  // Example 4: Show at key lifecycle moments
  const lifecycle: Extract<CadenceRules, { type: 'lifecycle' }> = {
    type: 'lifecycle',
    events: ['first_reflection_complete', 'first_deep_think'],
  };

  // Example 5: Show every 30 days, max 5 times
  const recurring: Extract<CadenceRules, { type: 'recurring' }> = {
    type: 'recurring',
    cooldown: { value: 30, unit: 'days' },
    max_times: 5,
  };

  return {
    occurrenceBased,
    timeBased,
    oneTime,
    lifecycle,
    recurring,
  };
}
