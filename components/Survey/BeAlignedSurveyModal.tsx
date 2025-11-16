/**
 * BeAligned Survey Modal
 *
 * Wraps the generic Survey component in StandardModal with BeAligned branding.
 * Handles survey submission flow with thank you acknowledgment.
 * Required completion (no close button until submitted).
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import StandardModal from '../StandardModal';
import { Survey } from './Survey';
import { SurveyTemplate, SurveyResponseData } from '../../types/survey';

interface BeAlignedSurveyModalProps {
  visible: boolean;
  survey: SurveyTemplate | null;
  onSubmit: (responses: SurveyResponseData) => Promise<void>;
  onComplete: () => void; // Called after thank you dismisses
  isSubmitting?: boolean;
}

export function BeAlignedSurveyModal({
  visible,
  survey,
  onSubmit,
  onComplete,
  isSubmitting = false,
}: BeAlignedSurveyModalProps) {
  const [showThankYou, setShowThankYou] = useState(false);

  // Reset thank you state when modal visibility changes
  useEffect(() => {
    if (!visible) {
      setShowThankYou(false);
    }
  }, [visible]);

  /**
   * Handle survey submission
   */
  const handleSubmit = async (responses: SurveyResponseData) => {
    console.log('[Survey] Submitting survey responses...');
    try {
      await onSubmit(responses);
      console.log('[Survey] Survey submitted successfully');

      // Show thank you message
      setShowThankYou(true);

      // Auto-dismiss after 3 seconds
      setTimeout(() => {
        setShowThankYou(false);
        onComplete();
      }, 3000);
    } catch (error) {
      console.error('[Survey] Survey submission error:', error);

      // Show user-facing error alert
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
      Alert.alert(
        'Submission Failed',
        `We couldn't save your survey responses: ${errorMessage}. Please try again or contact support if the issue persists.`,
        [{ text: 'OK' }]
      );

      throw error;
    }
  };

  /**
   * Prevent closing while survey is active (required completion)
   */
  const handleClose = () => {
    // Only allow close after thank you is shown
    if (showThankYou) {
      setShowThankYou(false);
      onComplete();
    }
    // Otherwise do nothing (required completion)
  };

  if (!survey) {
    return null;
  }

  return (
    <StandardModal
      visible={visible}
      onClose={handleClose}
      title={showThankYou ? 'Thank You!' : survey.title}
      subtitle={
        showThankYou
          ? undefined
          : survey.description
      }
      headerIcon="water"
      maxWidth={700}
      buttons={[]} // No buttons - Survey component handles its own navigation
    >
      {showThankYou ? (
        <ThankYouContent />
      ) : (
        <Survey
          survey={survey}
          onSubmit={handleSubmit}
          onDismiss={() => {}} // No dismiss - required completion
          isSubmitting={isSubmitting}
        />
      )}
    </StandardModal>
  );
}

/**
 * Thank You Content Component
 */
function ThankYouContent() {
  return (
    <View style={styles.thankYouContainer}>
      <View style={styles.thankYouIconContainer}>
        <Text style={styles.thankYouIcon}>💙</Text>
      </View>

      <Text style={styles.thankYouTitle}>Your Feedback Matters</Text>

      <Text style={styles.thankYouMessage}>
        Thank you for sharing your thoughts! Your insights are invaluable in helping us refine
        the BeAligned experience and better support you on your co-parenting journey.
      </Text>

      <Text style={styles.thankYouNote}>
        This window will close automatically...
      </Text>
    </View>
  );
}

// ================================================================
// STYLES
// ================================================================

const styles = StyleSheet.create({
  thankYouContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  thankYouIconContainer: {
    marginBottom: 24,
  },
  thankYouIcon: {
    fontSize: 48,
  },
  thankYouTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
    textAlign: 'center',
  },
  thankYouMessage: {
    fontSize: 16,
    lineHeight: 24,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 24,
  },
  thankYouNote: {
    fontSize: 14,
    color: '#9CA3AF',
    fontStyle: 'italic',
    textAlign: 'center',
  },
});
