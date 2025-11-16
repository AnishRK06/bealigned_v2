/**
 * Question Renderer Component
 *
 * Renders different question types (radio, checkbox, text, textarea, scale)
 * with consistent styling and validation.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Question,
  RadioQuestion,
  CheckboxQuestion,
  TextQuestion,
  TextareaQuestion,
  ScaleQuestion,
  QuestionResponse,
} from '../../types/survey';

interface QuestionRendererProps {
  question: Question;
  value?: QuestionResponse;
  onChange: (value: QuestionResponse) => void;
  error?: string;
}

export function QuestionRenderer({
  question,
  value,
  onChange,
  error,
}: QuestionRendererProps) {
  const [followUpText, setFollowUpText] = useState(value?.followUp || '');

  const handleValueChange = (newValue: string | string[] | number) => {
    onChange({
      value: newValue,
      followUp: followUpText || undefined,
    });
  };

  const handleFollowUpChange = (text: string) => {
    setFollowUpText(text);
    onChange({
      value: value?.value,
      followUp: text || undefined,
    });
  };

  const renderQuestion = () => {
    switch (question.type) {
      case 'radio':
        return (
          <RadioQuestionRenderer
            question={question}
            value={value?.value as string}
            onChange={handleValueChange}
          />
        );

      case 'checkbox':
        return (
          <CheckboxQuestionRenderer
            question={question}
            value={value?.value as string[]}
            onChange={handleValueChange}
          />
        );

      case 'text':
        return (
          <TextQuestionRenderer
            question={question}
            value={value?.value as string}
            onChange={handleValueChange}
          />
        );

      case 'textarea':
        return (
          <TextareaQuestionRenderer
            question={question}
            value={value?.value as string}
            onChange={handleValueChange}
          />
        );

      case 'scale':
        return (
          <ScaleQuestionRenderer
            question={question}
            value={value?.value as number}
            onChange={handleValueChange}
          />
        );

      default:
        return <Text style={styles.error}>Unknown question type</Text>;
    }
  };

  const showFollowUp =
    question.followUp &&
    value?.value !== undefined &&
    value?.value !== '' &&
    value?.value !== null;

  return (
    <View style={styles.container}>
      <View style={styles.questionHeader}>
        <Text style={styles.questionText}>
          {question.question}
          {question.required && <Text style={styles.required}> *</Text>}
        </Text>
      </View>

      {renderQuestion()}

      {showFollowUp && question.followUp && (
        <View style={styles.followUpContainer}>
          <Text style={styles.followUpLabel}>
            {question.followUp.question}
            {question.followUp.required && (
              <Text style={styles.required}> *</Text>
            )}
          </Text>
          <TextInput
            style={[
              styles.textInput,
              question.followUp.type === 'textarea' && styles.textareaInput,
            ]}
            value={followUpText}
            onChangeText={handleFollowUpChange}
            placeholder={question.followUp.placeholder}
            maxLength={question.followUp.maxLength}
            multiline={question.followUp.type === 'textarea'}
            numberOfLines={question.followUp.type === 'textarea' ? 4 : 1}
          />
        </View>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

// ================================================================
// RADIO QUESTION
// ================================================================

interface RadioQuestionRendererProps {
  question: RadioQuestion;
  value?: string;
  onChange: (value: string) => void;
}

function RadioQuestionRenderer({
  question,
  value,
  onChange,
}: RadioQuestionRendererProps) {
  return (
    <View style={styles.optionsContainer}>
      {question.options.map((option) => (
        <TouchableOpacity
          key={option.value}
          style={[
            styles.radioOption,
            value === option.value && styles.radioOptionSelected,
          ]}
          onPress={() => onChange(option.value)}
        >
          <View
            style={[
              styles.radioCircle,
              value === option.value && styles.radioCircleSelected,
            ]}
          >
            {value === option.value && (
              <View style={styles.radioCircleInner} />
            )}
          </View>
          <Text
            style={[
              styles.optionLabel,
              value === option.value && styles.optionLabelSelected,
            ]}
          >
            {option.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ================================================================
// CHECKBOX QUESTION
// ================================================================

interface CheckboxQuestionRendererProps {
  question: CheckboxQuestion;
  value?: string[];
  onChange: (value: string[]) => void;
}

function CheckboxQuestionRenderer({
  question,
  value = [],
  onChange,
}: CheckboxQuestionRendererProps) {
  const handleToggle = (optionValue: string) => {
    const newValue = value.includes(optionValue)
      ? value.filter((v) => v !== optionValue)
      : [...value, optionValue];
    onChange(newValue);
  };

  return (
    <View style={styles.optionsContainer}>
      {question.options.map((option) => {
        const isSelected = value.includes(option.value);
        return (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.checkboxOption,
              isSelected && styles.checkboxOptionSelected,
            ]}
            onPress={() => handleToggle(option.value)}
          >
            <View
              style={[
                styles.checkbox,
                isSelected && styles.checkboxSelected,
              ]}
            >
              {isSelected && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text
              style={[
                styles.optionLabel,
                isSelected && styles.optionLabelSelected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ================================================================
// TEXT QUESTION
// ================================================================

interface TextQuestionRendererProps {
  question: TextQuestion;
  value?: string;
  onChange: (value: string) => void;
}

function TextQuestionRenderer({
  question,
  value,
  onChange,
}: TextQuestionRendererProps) {
  return (
    <TextInput
      style={styles.textInput}
      value={value || ''}
      onChangeText={onChange}
      placeholder={question.placeholder}
      maxLength={question.maxLength}
    />
  );
}

// ================================================================
// TEXTAREA QUESTION
// ================================================================

interface TextareaQuestionRendererProps {
  question: TextareaQuestion;
  value?: string;
  onChange: (value: string) => void;
}

function TextareaQuestionRenderer({
  question,
  value,
  onChange,
}: TextareaQuestionRendererProps) {
  return (
    <TextInput
      style={[styles.textInput, styles.textareaInput]}
      value={value || ''}
      onChangeText={onChange}
      placeholder={question.placeholder}
      maxLength={question.maxLength}
      multiline
      numberOfLines={question.rows || 4}
    />
  );
}

// ================================================================
// SCALE QUESTION
// ================================================================

interface ScaleQuestionRendererProps {
  question: ScaleQuestion;
  value?: number;
  onChange: (value: number) => void;
}

function ScaleQuestionRenderer({
  question,
  value,
  onChange,
}: ScaleQuestionRendererProps) {
  const { min, max, step = 1, minLabel, maxLabel } = question;
  const values: number[] = [];

  for (let i = min; i <= max; i += step) {
    values.push(i);
  }

  // Use droplet icons for 1-5 scales, numbers for others
  const useDroplets = min === 1 && max === 5 && step === 1;

  if (useDroplets) {
    return (
      <View style={styles.scaleContainer}>
        <View style={styles.dropletContainer}>
          {values.map((scaleValue) => (
            <TouchableOpacity
              key={scaleValue}
              onPress={() => onChange(scaleValue)}
              style={styles.dropletButton}
            >
              <Ionicons
                name="water"
                size={32}
                color={
                  value && scaleValue <= value
                    ? '#3B82F6'
                    : '#D1D5DB'
                }
              />
            </TouchableOpacity>
          ))}
        </View>

        {(minLabel || maxLabel) && (
          <View style={styles.scaleLabels}>
            {minLabel && <Text style={styles.scaleLabel}>{minLabel}</Text>}
            <View style={{ flex: 1 }} />
            {maxLabel && <Text style={styles.scaleLabel}>{maxLabel}</Text>}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.scaleContainer}>
      <View style={styles.scaleOptions}>
        {values.map((scaleValue) => (
          <TouchableOpacity
            key={scaleValue}
            style={[
              styles.scaleOption,
              value === scaleValue && styles.scaleOptionSelected,
            ]}
            onPress={() => onChange(scaleValue)}
          >
            <Text
              style={[
                styles.scaleValue,
                value === scaleValue && styles.scaleValueSelected,
              ]}
            >
              {scaleValue}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {(minLabel || maxLabel) && (
        <View style={styles.scaleLabels}>
          {minLabel && <Text style={styles.scaleLabel}>{minLabel}</Text>}
          <View style={{ flex: 1 }} />
          {maxLabel && <Text style={styles.scaleLabel}>{maxLabel}</Text>}
        </View>
      )}
    </View>
  );
}

// ================================================================
// STYLES
// ================================================================

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  questionHeader: {
    marginBottom: 12,
  },
  questionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    lineHeight: 24,
  },
  required: {
    color: '#EF4444',
  },
  error: {
    color: '#EF4444',
    fontSize: 14,
  },
  errorText: {
    marginTop: 8,
    fontSize: 14,
    color: '#EF4444',
  },

  // Options container
  optionsContainer: {
    gap: 12,
  },

  // Radio styles
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  radioOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: '#3B82F6',
  },
  radioCircleInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#3B82F6',
  },

  // Checkbox styles
  checkboxOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  checkboxOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#3B82F6',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },

  // Option label
  optionLabel: {
    flex: 1,
    fontSize: 15,
    color: '#4B5563',
  },
  optionLabelSelected: {
    color: '#1F2937',
    fontWeight: '500',
  },

  // Text input styles
  textInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
  },
  textareaInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },

  // Scale styles
  scaleContainer: {
    gap: 12,
  },
  scaleOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  scaleOption: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#3B82F6',
  },
  scaleValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4B5563',
  },
  scaleValueSelected: {
    color: '#FFFFFF',
  },
  scaleLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scaleLabel: {
    fontSize: 13,
    color: '#6B7280',
  },

  // Droplet rating styles
  dropletContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  dropletButton: {
    padding: 8,
    marginHorizontal: 6,
  },

  // Follow-up styles
  followUpContainer: {
    marginTop: 16,
    paddingLeft: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#E5E7EB',
  },
  followUpLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
});
