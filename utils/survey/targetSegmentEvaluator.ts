/**
 * Target Segment Evaluator
 *
 * Evaluates whether a user matches the targeting conditions defined
 * in a survey campaign's target_segments configuration.
 */

import {
  TargetSegments,
  SegmentCondition,
  UserContext,
} from '../../types/survey';
import { daysSince } from './getUserContext';

/**
 * Evaluates whether a user context matches the target segments
 *
 * @param userContext - The user's metadata
 * @param targetSegments - The targeting rules from the campaign
 * @returns true if user matches, false otherwise
 */
export function evaluateTargetSegments(
  userContext: UserContext,
  targetSegments: TargetSegments
): boolean {
  const { operator, conditions } = targetSegments;

  if (conditions.length === 0) {
    // No conditions = everyone matches
    return true;
  }

  // Evaluate each condition
  const results = conditions.map((condition) =>
    evaluateCondition(userContext, condition)
  );

  // Apply operator logic
  if (operator === 'AND') {
    return results.every((result) => result === true);
  } else {
    // OR
    return results.some((result) => result === true);
  }
}

/**
 * Evaluates a single segment condition against user context
 *
 * @param userContext - The user's metadata
 * @param condition - The condition to evaluate
 * @returns true if condition matches, false otherwise
 */
function evaluateCondition(
  userContext: UserContext,
  condition: SegmentCondition
): boolean {
  const { type, operator, value, field } = condition;

  // Get the actual value from user context
  let actualValue: any;

  switch (type) {
    case 'alignment_code':
      actualValue = userContext.alignment_code;
      break;

    case 'user_type':
      actualValue = userContext.user_type;
      break;

    case 'account_age_days':
      if (userContext.account_created_at) {
        actualValue = daysSince(userContext.account_created_at);
      } else {
        actualValue = null;
      }
      break;

    case 'reflection_count':
      actualValue = userContext.reflection_count;
      break;

    case 'last_login_days_ago':
      if (userContext.last_login_at) {
        actualValue = daysSince(userContext.last_login_at);
      } else {
        actualValue = null;
      }
      break;

    case 'has_completed_deep_think':
      actualValue = (userContext.deep_think_count || 0) > 0;
      break;

    case 'custom_field':
      if (field && userContext.custom_fields) {
        actualValue = userContext.custom_fields[field];
      } else {
        actualValue = null;
      }
      break;

    default:
      console.warn(`Unknown segment condition type: ${type}`);
      return false;
  }

  // Evaluate operator
  return evaluateOperator(actualValue, operator, value);
}

/**
 * Evaluates an operator comparison
 *
 * @param actualValue - The actual value from user context
 * @param operator - The comparison operator
 * @param expectedValue - The expected value from the condition
 * @returns true if comparison matches, false otherwise
 */
function evaluateOperator(
  actualValue: any,
  operator: string,
  expectedValue: string | number | string[] | number[]
): boolean {
  // Handle null/undefined actual values
  if (actualValue === null || actualValue === undefined) {
    // Only 'not_equals' and 'not_in' can match null values
    if (operator === 'not_equals' || operator === 'not_in') {
      return true;
    }
    return false;
  }

  switch (operator) {
    case 'equals':
      return actualValue === expectedValue;

    case 'not_equals':
      return actualValue !== expectedValue;

    case 'greater_than':
      return actualValue > expectedValue;

    case 'less_than':
      return actualValue < expectedValue;

    case 'greater_than_or_equal':
      return actualValue >= expectedValue;

    case 'less_than_or_equal':
      return actualValue <= expectedValue;

    case 'contains':
      if (typeof actualValue === 'string' && typeof expectedValue === 'string') {
        return actualValue.toLowerCase().includes(expectedValue.toLowerCase());
      }
      return false;

    case 'not_contains':
      if (typeof actualValue === 'string' && typeof expectedValue === 'string') {
        return !actualValue.toLowerCase().includes(expectedValue.toLowerCase());
      }
      return true;

    case 'in':
      if (Array.isArray(expectedValue)) {
        return expectedValue.includes(actualValue);
      }
      return false;

    case 'not_in':
      if (Array.isArray(expectedValue)) {
        return !expectedValue.includes(actualValue);
      }
      return true;

    default:
      console.warn(`Unknown operator: ${operator}`);
      return false;
  }
}

/**
 * Example usage and testing helper
 */
export function exampleTargetSegmentEvaluation() {
  // Example 1: BeFlow1 users only
  const beFlow1Targeting: TargetSegments = {
    operator: 'AND',
    conditions: [
      {
        type: 'alignment_code',
        operator: 'equals',
        value: 'BeFlow1',
      },
    ],
  };

  // Example 2: New users (< 30 days) who haven't done Deep Think
  const newUsersNoDeepThink: TargetSegments = {
    operator: 'AND',
    conditions: [
      {
        type: 'account_age_days',
        operator: 'less_than',
        value: 30,
      },
      {
        type: 'has_completed_deep_think',
        operator: 'equals',
        value: false,
      },
    ],
  };

  // Example 3: Active users OR experts (multiple alignment codes)
  const activeOrExperts: TargetSegments = {
    operator: 'OR',
    conditions: [
      {
        type: 'last_login_days_ago',
        operator: 'less_than',
        value: 7,
      },
      {
        type: 'user_type',
        operator: 'in',
        value: ['admin', 'expert'],
      },
    ],
  };

  return {
    beFlow1Targeting,
    newUsersNoDeepThink,
    activeOrExperts,
  };
}
