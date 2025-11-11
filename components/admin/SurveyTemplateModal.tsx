/**
 * Survey Template Modal
 *
 * Modal for creating/editing survey templates
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import StandardModal from '../StandardModal';
import ds from '../../styles/design-system';

interface SurveyTemplateModalProps {
  visible: boolean;
  template: any | null;
  onClose: (saved: boolean) => void;
}

export default function SurveyTemplateModal({ visible, template, onClose }: SurveyTemplateModalProps) {
  return (
    <StandardModal
      visible={visible}
      onClose={() => onClose(false)}
      title={template ? 'Edit Template' : 'Create Template'}
      subtitle="Configure survey questions and settings"
      buttons={[
        {
          text: 'Cancel',
          onPress: () => onClose(false),
          variant: 'secondary',
        },
        {
          text: 'Save',
          onPress: () => onClose(true),
          variant: 'primary',
        },
      ]}
    >
      <View style={styles.content}>
        <Text style={styles.placeholderText}>
          Template editor coming soon
        </Text>
      </View>
    </StandardModal>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: ds.spacing[4],
  },
  placeholderText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.neutral[600],
    textAlign: 'center',
  },
});
