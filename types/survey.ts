/**
 * BeAligned Survey System Types
 *
 * Complete type definitions for the generic survey system including
 * templates, campaigns, responses, targeting, and cadence rules.
 */

// ================================================================
// QUESTION TYPES
// ================================================================

export type QuestionType = 'radio' | 'checkbox' | 'text' | 'textarea' | 'scale';

export interface QuestionOption {
  value: string;
  label: string;
}

export interface FollowUpQuestion {
  type: 'text' | 'textarea';
  question: string;
  required: boolean;
  maxLength?: number;
  placeholder?: string;
}

export interface BaseQuestion {
  id: string;
  type: QuestionType;
  question: string;
  required: boolean;
  followUp?: FollowUpQuestion;
}

export interface RadioQuestion extends BaseQuestion {
  type: 'radio';
  options: QuestionOption[];
}

export interface CheckboxQuestion extends BaseQuestion {
  type: 'checkbox';
  options: QuestionOption[];
  minSelections?: number;
  maxSelections?: number;
}

export interface TextQuestion extends BaseQuestion {
  type: 'text';
  maxLength?: number;
  placeholder?: string;
}

export interface TextareaQuestion extends BaseQuestion {
  type: 'textarea';
  maxLength?: number;
  placeholder?: string;
  rows?: number;
}

export interface ScaleQuestion extends BaseQuestion {
  type: 'scale';
  min: number;
  max: number;
  minLabel?: string;
  maxLabel?: string;
  step?: number;
}

export type Question =
  | RadioQuestion
  | CheckboxQuestion
  | TextQuestion
  | TextareaQuestion
  | ScaleQuestion;

// ================================================================
// SURVEY TEMPLATE TYPES
// ================================================================

export type SurveyDisplayMode = 'single-page' | 'multi-page';

export interface SurveyTemplate {
  id: string;
  name: string;
  title: string;
  description?: string;
  questions: Question[];
  requires_auth: boolean;
  is_active: boolean;
  display_mode?: SurveyDisplayMode; // Default: 'multi-page'
  created_at: string;
  updated_at: string;
}

export type CreateSurveyTemplate = Omit<SurveyTemplate, 'id' | 'created_at' | 'updated_at'>;
export type UpdateSurveyTemplate = Partial<CreateSurveyTemplate>;

// ================================================================
// TARGETING TYPES
// ================================================================

export type SegmentConditionType =
  | 'alignment_code'
  | 'user_type'
  | 'account_age_days'
  | 'reflection_count'
  | 'last_login_days_ago'
  | 'has_completed_deep_think'
  | 'custom_field';

export type SegmentOperator =
  | 'equals'
  | 'not_equals'
  | 'greater_than'
  | 'less_than'
  | 'greater_than_or_equal'
  | 'less_than_or_equal'
  | 'contains'
  | 'not_contains'
  | 'in'
  | 'not_in';

export interface SegmentCondition {
  type: SegmentConditionType;
  operator: SegmentOperator;
  value: string | number | string[] | number[];
  field?: string; // For custom_field type
}

export interface TargetSegments {
  operator: 'AND' | 'OR';
  conditions: SegmentCondition[];
}

// ================================================================
// CADENCE TYPES
// ================================================================

export type CadenceType =
  | 'occurrence_based'  // Show on specific occurrences (1st, 3rd, 5th reflection)
  | 'time_based'        // Show after time intervals (7 days, 30 days)
  | 'one_time'          // Show once ever
  | 'lifecycle'         // Show at lifecycle events (first login, first reflection complete)
  | 'recurring';        // Show repeatedly with cooldown period

export interface OccurrenceBasedCadence {
  type: 'occurrence_based';
  occurrences: number[]; // e.g., [1, 3, 5, 10] = 1st, 3rd, 5th, 10th occurrence
}

export interface TimeBasedCadence {
  type: 'time_based';
  intervals: {
    value: number;
    unit: 'minutes' | 'hours' | 'days' | 'weeks' | 'months';
  }[];
}

export interface OneTimeCadence {
  type: 'one_time';
  on_first_trigger_only: boolean;
}

export interface LifecycleCadence {
  type: 'lifecycle';
  events: (
    | 'first_login'
    | 'first_reflection_complete'
    | 'first_deep_think'
    | 'account_anniversary'
  )[];
}

export interface RecurringCadence {
  type: 'recurring';
  cooldown: {
    value: number;
    unit: 'hours' | 'days' | 'weeks' | 'months';
  };
  max_times?: number; // Optional limit on total showings
}

export type CadenceRules =
  | OccurrenceBasedCadence
  | TimeBasedCadence
  | OneTimeCadence
  | LifecycleCadence
  | RecurringCadence;

// ================================================================
// TRIGGER LOCATION TYPES
// ================================================================

export type TriggerLocation =
  | 'reflection_complete'
  | 'deep_think_invoked'
  | 'dashboard_open'
  | 'settings_open'
  | 'homepage_visit'
  | 'account_created'
  | 'custom';

// ================================================================
// SURVEY CAMPAIGN TYPES
// ================================================================

export interface SurveyCampaign {
  id: string;
  survey_template_id: string;
  name: string;
  description?: string;
  target_segments: TargetSegments;
  cadence_rules: CadenceRules;
  trigger_locations: TriggerLocation[];
  starts_at?: string;
  ends_at?: string;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type CreateSurveyCampaign = Omit<SurveyCampaign, 'id' | 'created_at' | 'updated_at'>;
export type UpdateSurveyCampaign = Partial<CreateSurveyCampaign>;

// ================================================================
// SURVEY RESPONSE TYPES
// ================================================================

export interface QuestionResponse {
  value?: string | string[] | number;
  followUp?: string;
}

export interface SurveyResponseData {
  [questionId: string]: QuestionResponse;
}

export interface UserSnapshot {
  alignment_code?: string;
  user_type?: string;
  days_since_signup?: number;
  reflection_count?: number;
  deep_think_count?: number;
  last_login_at?: string;
  [key: string]: any; // Allow custom fields
}

export interface SurveyResponse {
  id: string;
  survey_template_id: string;
  survey_campaign_id?: string;
  user_id?: string; // Nullable for anonymous responses
  trigger_location: TriggerLocation;
  context_type?: string;
  context_id?: string;
  user_snapshot?: UserSnapshot;
  responses: SurveyResponseData;
  started_at: string;
  completed_at?: string;
  device_type?: string;
  user_agent?: string;
  created_at: string;
}

export type CreateSurveyResponse = Omit<SurveyResponse, 'id' | 'created_at'>;
export type UpdateSurveyResponse = Partial<Pick<SurveyResponse, 'responses' | 'completed_at'>>;

// ================================================================
// USER SURVEY HISTORY TYPES
// ================================================================

export interface UserSurveyHistory {
  id: string;
  user_id: string;
  survey_campaign_id: string;
  trigger_location: TriggerLocation;
  context_type?: string;
  context_occurrence_count?: number;
  total_times_shown: number;
  total_times_completed: number;
  first_shown_at?: string;
  last_shown_at?: string;
  last_completed_at?: string;
  created_at: string;
  updated_at: string;
}

export type CreateUserSurveyHistory = Omit<UserSurveyHistory, 'id' | 'created_at' | 'updated_at'>;
export type UpdateUserSurveyHistory = Partial<
  Pick<
    UserSurveyHistory,
    'context_occurrence_count' |
    'total_times_shown' |
    'total_times_completed' |
    'last_shown_at' |
    'last_completed_at'
  >
>;

// ================================================================
// ADMIN NOTIFICATION PREFERENCE TYPES
// ================================================================

export type NotificationFrequency = 'immediate' | 'daily' | 'weekly';

export interface AdminNotificationPreferences {
  id: string;
  user_id: string;
  survey_responses_in_app: boolean;
  survey_responses_email: boolean;
  survey_responses_frequency: NotificationFrequency;
  deep_think_requests_in_app: boolean;
  deep_think_requests_email: boolean;
  user_signups_in_app: boolean;
  user_signups_email: boolean;
  reflection_milestones_in_app: boolean;
  reflection_milestones_email: boolean;
  created_at: string;
  updated_at: string;
}

export type CreateAdminNotificationPreferences = Omit<
  AdminNotificationPreferences,
  'id' | 'created_at' | 'updated_at'
>;
export type UpdateAdminNotificationPreferences = Partial<CreateAdminNotificationPreferences>;

// ================================================================
// SURVEY EVALUATION TYPES
// ================================================================

export interface UserContext {
  user_id?: string; // May be undefined for anonymous users
  alignment_code?: string;
  user_type?: string;
  account_created_at?: string;
  reflection_count?: number;
  deep_think_count?: number;
  last_login_at?: string;
  custom_fields?: Record<string, any>;
}

export interface SurveyEligibilityResult {
  eligible: boolean;
  campaign?: SurveyCampaign;
  template?: SurveyTemplate;
  reason?: string; // If not eligible, why?
}

export interface SurveyDisplayContext {
  trigger_location: TriggerLocation;
  context_type?: string;
  context_id?: string;
  context_occurrence_count?: number;
}

// ================================================================
// SURVEY HOOK TYPES
// ================================================================

export interface UseSurveyOptions {
  trigger_location: TriggerLocation;
  context_type?: string;
  context_id?: string;
  auto_check?: boolean; // Automatically check eligibility on mount
}

export interface UseSurveyReturn {
  // State
  isLoading: boolean;
  isEligible: boolean;
  survey: SurveyTemplate | null;
  campaign: SurveyCampaign | null;
  error: string | null;

  // Actions
  checkEligibility: () => Promise<SurveyEligibilityResult>;
  startSurvey: () => Promise<string>; // Returns response ID
  submitResponse: (responses: SurveyResponseData) => Promise<void>;
  dismissSurvey: () => void;

  // Response state
  responseId: string | null;
  isSubmitting: boolean;
  submitError: string | null;
}

// ================================================================
// SURVEY ANALYTICS TYPES
// ================================================================

export interface SurveyAnalytics {
  campaign_id: string;
  template_id: string;
  total_shown: number;
  total_started: number;
  total_completed: number;
  completion_rate: number;
  average_time_to_complete_seconds?: number;
  responses_by_question: {
    [questionId: string]: {
      response_count: number;
      value_distribution: {
        [value: string]: number;
      };
    };
  };
}

export interface CampaignPerformance {
  campaign: SurveyCampaign;
  template: SurveyTemplate;
  analytics: SurveyAnalytics;
  date_range: {
    start: string;
    end: string;
  };
}
