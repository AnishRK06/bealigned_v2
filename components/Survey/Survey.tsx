/**
 * Survey Component
 *
 * Main survey display component that handles:
 * - Multi-question survey flow
 * - Validation
 * - Progress tracking
 * - Submission
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SurveyTemplate, SurveyResponseData, QuestionResponse } from '../../types/survey';
import { QuestionRenderer } from './QuestionRenderer';

interface SurveyProps {
  survey: SurveyTemplate;
  onSubmit: (responses: SurveyResponseData) => Promise<void>;
  onDismiss: () => void;
  isSubmitting?: boolean;
}

export function Survey({
  survey,
  onSubmit,
  onDismiss,
  isSubmitting = false,
}: SurveyProps) {
  const [responses, setResponses] = useState<SurveyResponseData>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isValidating, setIsValidating] = useState(false);
  const [showCloseConfirmation, setShowCloseConfirmation] = useState(false);

  // Determine display mode (default to multi-page for backward compatibility)
  const displayMode = survey.display_mode || 'multi-page';
  const isSinglePage = displayMode === 'single-page';

  const currentQuestion = survey.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === survey.questions.length - 1;
  const totalQuestions = survey.questions.length;
  const progress = ((currentQuestionIndex + 1) / totalQuestions) * 100;

  /**
   * Handle response change for any question (supports both modes)
   */
  const handleResponseChange = (value: QuestionResponse, questionId?: string) => {
    const targetQuestionId = questionId || currentQuestion.id;

    setResponses((prev) => ({
      ...prev,
      [targetQuestionId]: value,
    }));

    // Clear error for this question
    if (errors[targetQuestionId]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[targetQuestionId];
        return newErrors;
      });
    }
  };

  /**
   * Handle close attempt - show confirmation dialog
   */
  const handleCloseAttempt = () => {
    setShowCloseConfirmation(true);
  };

  /**
   * Confirm close - actually dismiss the survey
   */
  const handleConfirmClose = () => {
    setShowCloseConfirmation(false);
    onDismiss();
  };

  /**
   * Cancel close - stay in survey
   */
  const handleCancelClose = () => {
    setShowCloseConfirmation(false);
  };

  /**
   * Validate current question
   */
  const validateCurrentQuestion = (): boolean => {
    const response = responses[currentQuestion.id];

    // Check required field
    if (currentQuestion.required) {
      if (!response || !response.value || response.value === '') {
        setErrors({
          [currentQuestion.id]: 'This question is required',
        });
        return false;
      }

      // Check array values (checkboxes)
      if (Array.isArray(response.value) && response.value.length === 0) {
        setErrors({
          [currentQuestion.id]: 'Please select at least one option',
        });
        return false;
      }
    }

    // Check follow-up required
    if (currentQuestion.followUp?.required && response?.value) {
      if (!response.followUp || response.followUp.trim() === '') {
        setErrors({
          [currentQuestion.id]: 'Follow-up response is required',
        });
        return false;
      }
    }

    // Check checkbox min/max selections
    if (currentQuestion.type === 'checkbox') {
      const checkboxResponse = response?.value as string[] | undefined;
      const minSelections = (currentQuestion as any).minSelections;
      const maxSelections = (currentQuestion as any).maxSelections;

      if (minSelections && checkboxResponse && checkboxResponse.length < minSelections) {
        setErrors({
          [currentQuestion.id]: `Please select at least ${minSelections} option(s)`,
        });
        return false;
      }

      if (maxSelections && checkboxResponse && checkboxResponse.length > maxSelections) {
        setErrors({
          [currentQuestion.id]: `Please select at most ${maxSelections} option(s)`,
        });
        return false;
      }
    }

    return true;
  };

  /**
   * Go to next question
   */
  const handleNext = () => {
    if (!validateCurrentQuestion()) {
      return;
    }

    if (isLastQuestion) {
      handleSubmit();
    } else {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  /**
   * Go to previous question
   */
  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
      setErrors({});
    }
  };

  /**
   * Submit survey
   */
  const handleSubmit = async () => {
    setIsValidating(true);

    // Validate all required questions
    const allErrors: Record<string, string> = {};

    for (const question of survey.questions) {
      if (question.required) {
        const response = responses[question.id];
        if (!response || !response.value || response.value === '') {
          allErrors[question.id] = 'This question is required';
        }

        if (Array.isArray(response?.value) && response.value.length === 0) {
          allErrors[question.id] = 'Please select at least one option';
        }
      }
    }

    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      setIsValidating(false);
      // Go back to first unanswered question
      const firstErrorIndex = survey.questions.findIndex(
        (q) => allErrors[q.id]
      );
      if (firstErrorIndex !== -1) {
        setCurrentQuestionIndex(firstErrorIndex);
      }
      return;
    }

    setIsValidating(false);

    try {
      await onSubmit(responses);
    } catch (error) {
      console.error('Survey submission error:', error);
      setErrors({
        _general: 'Failed to submit survey. Please try again.',
      });
    }
  };

  /**
   * Get response count for progress
   */
  const getResponseCount = (): number => {
    return Object.keys(responses).filter((key) => {
      const response = responses[key];
      return response && response.value !== undefined && response.value !== '';
    }).length;
  };

  /**
   * Validate all questions (for single-page mode)
   */
  const validateAllQuestions = (): boolean => {
    const allErrors: Record<string, string> = {};

    for (const question of survey.questions) {
      const response = responses[question.id];

      // Check required field
      if (question.required) {
        if (!response || !response.value || response.value === '') {
          allErrors[question.id] = 'This question is required';
        } else if (Array.isArray(response.value) && response.value.length === 0) {
          allErrors[question.id] = 'Please select at least one option';
        }
      }

      // Check follow-up required
      if (question.followUp?.required && response?.value) {
        if (!response.followUp || response.followUp.trim() === '') {
          allErrors[question.id] = 'Follow-up response is required';
        }
      }
    }

    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      return false;
    }

    return true;
  };

  /**
   * Handle submit for single-page mode
   */
  const handleSinglePageSubmit = async () => {
    if (!validateAllQuestions()) {
      return;
    }

    setIsValidating(true);

    try {
      await onSubmit(responses);
    } catch (error) {
      console.error('Survey submission error:', error);
      setErrors({
        _general: 'Failed to submit survey. Please try again.',
      });
    } finally {
      setIsValidating(false);
    }
  };

  /**
   * Render single-page mode: all questions in one scrollable view
   */
  const renderSinglePage = () => (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>{survey.title}</Text>
          <TouchableOpacity onPress={handleCloseAttempt} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        {survey.description && (
          <Text style={styles.description}>{survey.description}</Text>
        )}
      </View>

      {/* All Questions */}
      <ScrollView
        style={styles.questionContainer}
        contentContainerStyle={styles.singlePageContent}
      >
        {survey.questions.map((question, index) => (
          <View key={question.id} style={styles.singlePageQuestionWrapper}>
            <QuestionRenderer
              question={question}
              value={responses[question.id]}
              onChange={(value) => handleResponseChange(value, question.id)}
              error={errors[question.id]}
            />
            {index < survey.questions.length - 1 && (
              <View style={styles.questionDivider} />
            )}
          </View>
        ))}

        {errors._general && (
          <Text style={styles.generalError}>{errors._general}</Text>
        )}
      </ScrollView>

      {/* Single-page navigation: Cancel and Submit */}
      <View style={styles.navigation}>
        <TouchableOpacity
          style={[styles.navButton, styles.secondaryButton]}
          onPress={handleCloseAttempt}
          disabled={isSubmitting || isValidating}
        >
          <Text style={[styles.navButtonText, styles.secondaryButtonText]}>
            Cancel
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navButton, styles.primaryButton]}
          onPress={handleSinglePageSubmit}
          disabled={isSubmitting || isValidating}
        >
          {isSubmitting || isValidating ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={[styles.navButtonText, styles.primaryButtonText]}>
              Submit
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  /**
   * Render multi-page mode: one question at a time with navigation
   */
  const renderMultiPage = () => (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>{survey.title}</Text>
          <TouchableOpacity onPress={handleCloseAttempt} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        {survey.description && (
          <Text style={styles.description}>{survey.description}</Text>
        )}

        {/* Progress bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
          <Text style={styles.progressText}>
            Question {currentQuestionIndex + 1} of {totalQuestions}
          </Text>
        </View>
      </View>

      {/* Question */}
      <ScrollView
        style={styles.questionContainer}
        contentContainerStyle={styles.questionContent}
      >
        <QuestionRenderer
          question={currentQuestion}
          value={responses[currentQuestion.id]}
          onChange={handleResponseChange}
          error={errors[currentQuestion.id]}
        />

        {errors._general && (
          <Text style={styles.generalError}>{errors._general}</Text>
        )}
      </ScrollView>

      {/* Navigation */}
      <View style={styles.navigation}>
        <TouchableOpacity
          style={[
            styles.navButton,
            styles.secondaryButton,
            currentQuestionIndex === 0 && styles.navButtonDisabled,
          ]}
          onPress={handlePrevious}
          disabled={currentQuestionIndex === 0}
        >
          <Text
            style={[
              styles.navButtonText,
              styles.secondaryButtonText,
              currentQuestionIndex === 0 && styles.navButtonTextDisabled,
            ]}
          >
            Previous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navButton, styles.primaryButton]}
          onPress={handleNext}
          disabled={isSubmitting || isValidating}
        >
          {isSubmitting || isValidating ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={[styles.navButtonText, styles.primaryButtonText]}>
              {isLastQuestion ? 'Submit' : 'Next'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  // Return appropriate render based on display mode
  return (
    <>
      {isSinglePage ? renderSinglePage() : renderMultiPage()}

      {/* Close Confirmation Modal */}
      <Modal
        visible={showCloseConfirmation}
        transparent
        animationType="fade"
        onRequestClose={handleCancelClose}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmationModal}>
            {/* Warning Icon */}
            <View style={styles.confirmationIconContainer}>
              <Ionicons name="alert-circle-outline" size={56} color="#F59E0B" />
            </View>

            {/* Title */}
            <Text style={styles.confirmationTitle}>Leave Survey?</Text>

            {/* Message */}
            <Text style={styles.confirmationMessage}>
              Your progress will be lost. Are you sure you want to leave?
            </Text>

            {/* Buttons */}
            <View style={styles.confirmationButtons}>
              <TouchableOpacity
                style={[styles.confirmationButton, styles.confirmationButtonSecondary]}
                onPress={handleCancelClose}
              >
                <Text style={styles.confirmationButtonTextSecondary}>Stay</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmationButton, styles.confirmationButtonPrimary]}
                onPress={handleConfirmClose}
              >
                <Text style={styles.confirmationButtonTextPrimary}>Leave</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

// ================================================================
// STYLES
// ================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Header
  header: {
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginRight: 12,
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    fontSize: 24,
    color: '#9CA3AF',
    fontWeight: '300',
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 16,
  },

  // Progress
  progressContainer: {
    gap: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },

  // Question
  questionContainer: {
    flex: 1,
  },
  questionContent: {
    padding: 20,
  },

  // Single-page mode
  singlePageContent: {
    padding: 20,
    paddingBottom: 40,
  },
  singlePageQuestionWrapper: {
    marginBottom: 0,
  },
  questionDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 24,
  },

  // Errors
  generalError: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    fontSize: 14,
    color: '#991B1B',
  },

  // Navigation
  navigation: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  navButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  navButtonDisabled: {
    opacity: 0.4,
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
  },
  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  navButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  primaryButtonText: {
    color: '#FFFFFF',
  },
  secondaryButtonText: {
    color: '#4B5563',
  },
  navButtonTextDisabled: {
    color: '#9CA3AF',
  },

  // Confirmation Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmationModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  confirmationIconContainer: {
    marginBottom: 16,
  },
  confirmationTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  confirmationMessage: {
    fontSize: 16,
    lineHeight: 24,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  confirmationButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmationButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  confirmationButtonSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  confirmationButtonPrimary: {
    backgroundColor: '#F59E0B',
  },
  confirmationButtonTextSecondary: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4B5563',
  },
  confirmationButtonTextPrimary: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
