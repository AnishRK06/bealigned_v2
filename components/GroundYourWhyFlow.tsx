/**
 * Ground Your Why Flow
 *
 * Multi-step modal flow for setting up user's parenting Why and reminder preferences
 * Based on mockups: new_dashboard_why_1 through new_dashboard_why_7
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ds from '../styles/design-system';
import { supabase } from '../lib/supabase';

interface GroundYourWhyFlowProps {
  visible: boolean;
  onClose: () => void;
  onComplete: (data: WhyFlowData) => Promise<void>;
  initialWhy?: string;
  initialValues?: string[];
  activeAnchorCount?: number;
  editingAnchorId?: string | null; // If provided, we're editing an existing anchor
  initialCue?: string;
  initialTriggerType?: 'time' | 'location' | 'action';
}

export interface WhyFlowData {
  values: string[];
  whyText: string;
  triggerType: 'time' | 'location' | 'action';
  triggerCategory?: 'time' | 'location' | 'action';
  cueDescription: string;
  commitmentText?: string; // AI-generated commitment statement
  timePattern?: string;
  timeOfDay?: string;
  customDays?: number[];
}

const PRESET_VALUES = [
  'Patience',
  'Accountability',
  'Respect',
  'Empathy',
  'Courage',
  'Flexibility',
  'Peace',
  'Love',
  'Presence',
  'Integrity',
  'Kindness',
  'Leadership',
  'Self-discipline',
  'Curiosity',
];

const WHY_EXAMPLES = [
  'To protect my child\'s peace—especially when I feel provoked.',
  'To be the calm my child can count on.',
  'To model what love looks like even in hard moments.',
  'So my child never has to be the go-between.',
];

const TIME_BASED_CUES = [
  { label: 'Before a custody exchange', description: 'Before a custody exchange' },
  { label: 'At bedtime', description: 'At bedtime' },
  { label: 'Friday evenings', description: 'Friday evenings' },
  { label: 'When I wake up in the morning', description: 'When I wake up in the morning' },
  { label: 'During my morning coffee', description: 'During my morning coffee' },
  { label: 'After I drop off the kids', description: 'After I drop off the kids' },
];

const LOCATION_BASED_CUES = [
  { label: 'At the front door', description: 'When I\'m at the front door' },
  { label: 'In the car before drop-off', description: 'When I\'m in the car before drop-off' },
  { label: 'School parking lot', description: 'When I\'m in the school parking lot' },
  { label: 'At a court related appointment', description: 'When I\'m at a court related appointment' },
  { label: 'At their house', description: 'When I\'m at their house' },
  { label: 'In the parking lot', description: 'When I\'m in the parking lot' },
];

const ACTION_BASED_CUES = [
  { label: 'When I get a text from my co-parent', description: 'When I get a text from my co-parent' },
  { label: 'Before I respond to an email', description: 'Before I respond to an email' },
  { label: 'When I feel tension in my chest', description: 'When I feel tension in my chest' },
  { label: 'After I drop the kids off', description: 'After I drop the kids off' },
  { label: 'Before a difficult conversation', description: 'Before a difficult conversation' },
  { label: 'When I feel overwhelmed', description: 'When I feel overwhelmed' },
];

export default function GroundYourWhyFlow({
  visible,
  onClose,
  onComplete,
  initialWhy = '',
  initialValues = [],
  activeAnchorCount = 0,
  editingAnchorId = null,
  initialCue = '',
  initialTriggerType = 'time',
}: GroundYourWhyFlowProps) {
  // Skip intro when editing
  const [step, setStep] = useState(editingAnchorId ? 1 : 0);
  const [loading, setLoading] = useState(false);

  // Step 1: Values selection
  const [selectedValues, setSelectedValues] = useState<string[]>(initialValues);
  const [customValue, setCustomValue] = useState('');

  // Step 2: Why text
  const [whyText, setWhyText] = useState(initialWhy);

  // Step 3: Trigger type
  const [triggerType, setTriggerType] = useState<'time' | 'location' | 'action'>(initialTriggerType);

  // Step 4: Cue selection
  const [selectedCue, setSelectedCue] = useState(initialCue);
  const [customCue, setCustomCue] = useState('');

  // Step 5: AI-generated commitment
  const [commitmentText, setCommitmentText] = useState('');
  const [generatingCommitment, setGeneratingCommitment] = useState(false);

  // Total steps: 0 (intro), 1 (values), 2 (why), 3 (trigger), 4 (cue), 5 (review)
  const totalSteps = 5;

  // Reset form state when modal opens or editing changes
  useEffect(() => {
    if (visible) {
      setStep(editingAnchorId ? 1 : 0);
      setSelectedValues(initialValues);
      setWhyText(initialWhy);
      setTriggerType(initialTriggerType);
      setSelectedCue(initialCue);
      setCustomValue('');
      setCustomCue('');
    }
  }, [visible, editingAnchorId, initialValues, initialWhy, initialTriggerType, initialCue]);

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1);
    } else {
      onClose();
    }
  };

  const handleCancel = () => {
    const isEditing = !!editingAnchorId;
    const message = isEditing
      ? 'Your changes will not be saved. Are you sure you want to cancel?'
      : 'Your progress will be lost. Are you sure you want to cancel?';

    if (confirm(message)) {
      onClose();
    }
  };

  // Generate AI commitment text from user's Why, values, and cue
  const generateCommitment = async () => {
    setGeneratingCommitment(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-commitment-text', {
        body: {
          whyText,
          values: selectedValues,
          cueDescription: customCue || selectedCue,
        },
      });

      if (error) {
        console.error('Failed to generate commitment:', error);
        // Fallback to rule-based generation
        const fallbackCommitment = generateFallbackCommitment();
        setCommitmentText(fallbackCommitment);
      } else if (data?.commitmentText) {
        setCommitmentText(data.commitmentText);
        console.log('✅ AI commitment generated:', data.commitmentText);
      } else {
        // No commitment returned, use fallback
        const fallbackCommitment = generateFallbackCommitment();
        setCommitmentText(fallbackCommitment);
      }
    } catch (err) {
      console.error('Error calling commitment generation:', err);
      // Fallback to rule-based generation
      const fallbackCommitment = generateFallbackCommitment();
      setCommitmentText(fallbackCommitment);
    } finally {
      setGeneratingCommitment(false);
    }
  };

  // Fallback commitment generation (rule-based) if AI fails
  const generateFallbackCommitment = (): string => {
    const cueText = customCue || selectedCue;
    const valuesText = selectedValues.join(', ');

    // Smart handling of "When" - avoid duplication
    const cueStart = cueText.startsWith('When ') || cueText.startsWith('when ')
      ? cueText.substring(5)
      : cueText;

    // Ensure whyText flows naturally
    const whyFlow = whyText.startsWith('To ')
      ? whyText.substring(3).charAt(0).toLowerCase() + whyText.substring(4)
      : whyText.charAt(0).toLowerCase() + whyText.substring(1);

    return `When ${cueStart}, I will pause and open BeAligned because I want to ${whyFlow}.\n\nI want to lead with ${valuesText}—so my child feels safe and free.`;
  };

  const handleNext = async () => {
    if (step === 1) {
      // Values step - can proceed if 2-3 values selected
      if (selectedValues.length >= 2 && selectedValues.length <= 3) {
        setStep(2);
      }
    } else if (step === 2) {
      // Why text step - can proceed if text entered
      if (whyText.trim()) {
        setStep(3);
      }
    } else if (step === 3) {
      // Trigger type step - advance to cue selection for all types
      setStep(4);
    } else if (step === 4) {
      // Cue selection step (works for all trigger types)
      if (selectedCue || customCue.trim()) {
        // Generate AI commitment before showing review
        await generateCommitment();
        setStep(5); // Go to review
      }
    } else if (step === 5) {
      // Final review/commitment step - save
      setLoading(true);
      try {
        await onComplete({
          values: selectedValues,
          whyText,
          triggerType,
          triggerCategory: triggerType,
          cueDescription: customCue || selectedCue,
          commitmentText, // Include AI-generated commitment
          timePattern: 'daily',
          timeOfDay: 'morning',
        });
        onClose();
      } catch (error) {
        console.error('Error saving Why:', error);
        alert('Failed to save Why. Please try again.');
      } finally {
        setLoading(false);
      }
    }
  };

  const toggleValue = (value: string) => {
    if (selectedValues.includes(value)) {
      setSelectedValues(selectedValues.filter(v => v !== value));
    } else if (selectedValues.length < 3) {
      setSelectedValues([...selectedValues, value]);
    }
  };

  const addCustomValue = () => {
    const trimmedValue = customValue.trim();
    if (!trimmedValue || selectedValues.length >= 3) return;

    // Check for duplicate (case-insensitive)
    const isDuplicate = selectedValues.some(
      existingValue => existingValue.toLowerCase() === trimmedValue.toLowerCase()
    );

    if (isDuplicate) {
      alert('You\'ve already added this value. Please enter a different one.');
      return;
    }

    setSelectedValues([...selectedValues, trimmedValue]);
    setCustomValue('');
  };

  const insertWhyExample = (example: string) => {
    setWhyText(example);
  };

  const canProceed = () => {
    if (step === 1) return selectedValues.length >= 2 && selectedValues.length <= 3;
    if (step === 2) return whyText.trim().length > 0;
    if (step === 3) return true; // Can always select trigger type
    if (step === 4) return selectedCue || customCue.trim();
    if (step === 5) return true; // Final review
    return false;
  };

  const renderProgressBar = () => (
    <View style={styles.progressContainer}>
      {Array.from({ length: totalSteps }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.progressSegment,
            index < step && styles.progressSegmentActive,
          ]}
        />
      ))}
    </View>
  );

  const renderStep = () => {
    // Step 0: Introduction
    if (step === 0) {
      return (
        <View style={styles.introContainer}>
          <View style={styles.iconCircle}>
            <Ionicons name="radio-button-on" size={48} color={ds.colors.primary.main} />
          </View>
          <Text style={styles.introTitle}>Let's Ground in Your Why.</Text>
          <Text style={styles.introSubtitle}>
            When things get hard, your child needs your calm, not your conflict.
          </Text>
          <Text style={styles.introBody}>
            Let's take a few minutes to name what drives you—so you can come back to it when it matters most.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => setStep(1)}>
            <Text style={styles.primaryButtonText}>Start →</Text>
          </TouchableOpacity>
          <View style={styles.taglineContainer}>
            <Ionicons name="water-outline" size={16} color={ds.colors.primary.main} />
            <Text style={styles.tagline}>Pause. Reflect. Align.</Text>
          </View>
        </View>
      );
    }

    // Step 1: Values Selection
    if (step === 1) {
      return (
        <View>
          <Text style={styles.stepTitle}>What values do you want to live by—especially in conflict?</Text>
          <Text style={styles.stepSubtitle}>Tap 2–3 values that reflect who you want to be as a parent.</Text>

          <View style={styles.valueCounter}>
            <Text style={styles.valueCounterText}>
              {selectedValues.length} of 2-3 values selected
            </Text>
          </View>

          <View style={styles.valueGrid}>
            {PRESET_VALUES.map(value => (
              <TouchableOpacity
                key={value}
                style={[
                  styles.valueChip,
                  selectedValues.includes(value) && styles.valueChipSelected,
                ]}
                onPress={() => toggleValue(value)}
              >
                <Text style={[
                  styles.valueChipText,
                  selectedValues.includes(value) && styles.valueChipTextSelected,
                ]}>
                  {value}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Display custom values that were added */}
          {selectedValues.filter(v => !PRESET_VALUES.includes(v)).length > 0 && (
            <View style={styles.customValuesDisplay}>
              <Text style={styles.customValuesLabel}>YOUR CUSTOM VALUES:</Text>
              <View style={styles.customValuesGrid}>
                {selectedValues.filter(v => !PRESET_VALUES.includes(v)).map(value => (
                  <View key={value} style={styles.customValueChip}>
                    <Text style={styles.customValueChipText}>{value}</Text>
                    <TouchableOpacity
                      onPress={() => toggleValue(value)}
                      style={styles.customValueRemove}
                    >
                      <Ionicons name="close-circle" size={18} color={ds.colors.primary.main} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={styles.customValueContainer}>
            <TextInput
              style={styles.customValueInput}
              placeholder="Type your own value..."
              placeholderTextColor={ds.colors.text.tertiary}
              value={customValue}
              onChangeText={setCustomValue}
              onSubmitEditing={addCustomValue}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={[
                styles.addValueButton,
                (!customValue.trim() || selectedValues.length >= 3) && styles.addValueButtonDisabled
              ]}
              onPress={addCustomValue}
              disabled={!customValue.trim() || selectedValues.length >= 3}
            >
              <Text style={[
                styles.addValueButtonText,
                (!customValue.trim() || selectedValues.length >= 3) && styles.addValueButtonTextDisabled
              ]}>
                + Add
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    // Step 2: Why Text
    if (step === 2) {
      return (
        <View>
          <Text style={styles.stepTitle}>What's your parenting Why?</Text>
          <Text style={styles.stepSubtitle}>
            Write one sentence that reminds you what matters most—especially when you're triggered.
          </Text>

          <TextInput
            style={styles.whyInput}
            multiline
            numberOfLines={4}
            placeholder="Type your Why here..."
            placeholderTextColor={ds.colors.text.tertiary}
            value={whyText}
            onChangeText={setWhyText}
            maxLength={300}
          />
          <Text style={styles.characterCount}>{whyText.length} characters</Text>

          {selectedValues.length > 0 && (
            <View style={styles.autofillHelper}>
              <Text style={styles.autofillTitle}>OPTIONAL AUTOFILL HELPER</Text>
              <Text style={styles.autofillExample}>
                "I want to raise a child who feels safe and loved. That starts with me showing up with{' '}
                {selectedValues.join(', ')}."
              </Text>
            </View>
          )}

          <View style={styles.examplesContainer}>
            <Text style={styles.examplesTitle}>Tap to auto-fill or inspire:</Text>
            {WHY_EXAMPLES.map((example, index) => (
              <TouchableOpacity
                key={index}
                style={styles.exampleChip}
                onPress={() => insertWhyExample(example)}
              >
                <Text style={styles.exampleText}>{example}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      );
    }

    // Step 3: Trigger Type Selection
    if (step === 3) {
      return (
        <View>
          <Text style={styles.stepTitle}>What moment will remind you to pause and re-align?</Text>
          <Text style={styles.stepSubtitle}>Choose a moment that tends to challenge your calm.</Text>

          <View style={styles.triggerGrid}>
            <TouchableOpacity
              style={[
                styles.triggerCard,
                triggerType === 'time' && styles.triggerCardSelected,
              ]}
              onPress={() => setTriggerType('time')}
            >
              <View style={styles.triggerIconCircle}>
                <Ionicons name="time-outline" size={24} color={ds.colors.primary.main} />
              </View>
              <View style={styles.triggerCardContent}>
                <Text style={styles.triggerCardTitle}>Time-based</Text>
                <Text style={styles.triggerCardSubtitle}>A specific moment in your routine</Text>
                <Text style={styles.triggerCardExample}>
                  e.g., Before a custody exchange, at bedtime, Friday evenings
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.triggerCard,
                triggerType === 'location' && styles.triggerCardSelected,
              ]}
              onPress={() => setTriggerType('location')}
            >
              <View style={styles.triggerIconCircle}>
                <Ionicons name="location-outline" size={24} color={ds.colors.primary.main} />
              </View>
              <View style={styles.triggerCardContent}>
                <Text style={styles.triggerCardTitle}>Location-based</Text>
                <Text style={styles.triggerCardSubtitle}>When you're in a certain place</Text>
                <Text style={styles.triggerCardExample}>
                  e.g., In the car before a drop-off, outside court, at the front door
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.triggerCard,
                triggerType === 'action' && styles.triggerCardSelected,
              ]}
              onPress={() => setTriggerType('action')}
            >
              <View style={styles.triggerIconCircle}>
                <Ionicons name="pulse-outline" size={24} color={ds.colors.primary.main} />
              </View>
              <View style={styles.triggerCardContent}>
                <Text style={styles.triggerCardTitle}>Action-based</Text>
                <Text style={styles.triggerCardSubtitle}>Before or after a specific action</Text>
                <Text style={styles.triggerCardExample}>
                  e.g., When I get a message from my co-parent, when I feel tension in my chest
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    // Step 4: Time-based Cue Selection
    if (step === 4 && triggerType === 'time') {
      return (
        <View>
          <Text style={styles.stepTitle}>Time-based Cues</Text>
          <Text style={styles.stepSubtitle}>Select or create the specific moment of intention to pause.</Text>

          <View style={styles.cueList}>
            {TIME_BASED_CUES.map((cue, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.cueOption,
                  selectedCue === cue.description && !customCue && styles.cueOptionSelected,
                ]}
                onPress={() => {
                  setSelectedCue(cue.description);
                  setCustomCue('');
                }}
              >
                <View style={styles.radioButton}>
                  {selectedCue === cue.description && !customCue && (
                    <View style={styles.radioButtonInner} />
                  )}
                </View>
                <Text style={styles.cueOptionText}>{cue.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.customCueButton}
            onPress={() => {
              setSelectedCue('');
              // Focus on custom input
            }}
          >
            <Ionicons name="add-circle-outline" size={20} color={ds.colors.primary.main} />
            <Text style={styles.customCueButtonText}>Create your own cue</Text>
          </TouchableOpacity>

          {!selectedCue && (
            <TextInput
              style={styles.customCueInput}
              placeholder="Describe your custom cue..."
              placeholderTextColor={ds.colors.text.tertiary}
              value={customCue}
              onChangeText={(text) => {
                setCustomCue(text);
                setSelectedCue('');
              }}
            />
          )}
        </View>
      );
    }

    // Step 4: Location-based Cue Selection
    if (step === 4 && triggerType === 'location') {
      return (
        <View>
          <Text style={styles.stepTitle}>Location-based Cues</Text>
          <Text style={styles.stepSubtitle}>Select or create the specific place of intention to pause.</Text>

          <View style={styles.cueList}>
            {LOCATION_BASED_CUES.map((cue, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.cueOption,
                  selectedCue === cue.description && !customCue && styles.cueOptionSelected,
                ]}
                onPress={() => {
                  setSelectedCue(cue.description);
                  setCustomCue('');
                }}
              >
                <View style={styles.radioButton}>
                  {selectedCue === cue.description && !customCue && (
                    <View style={styles.radioButtonInner} />
                  )}
                </View>
                <Text style={styles.cueOptionText}>{cue.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.customCueButton}
            onPress={() => {
              setSelectedCue('');
            }}
          >
            <Ionicons name="add-circle-outline" size={20} color={ds.colors.primary.main} />
            <Text style={styles.customCueButtonText}>Create your own cue</Text>
          </TouchableOpacity>

          {!selectedCue && (
            <TextInput
              style={styles.customCueInput}
              placeholder="Describe your custom location cue..."
              placeholderTextColor={ds.colors.text.tertiary}
              value={customCue}
              onChangeText={(text) => {
                setCustomCue(text);
                setSelectedCue('');
              }}
            />
          )}
        </View>
      );
    }

    // Step 4: Action-based Cue Selection
    if (step === 4 && triggerType === 'action') {
      return (
        <View>
          <Text style={styles.stepTitle}>Action-based Cues</Text>
          <Text style={styles.stepSubtitle}>Select or create the specific action of intention to pause.</Text>

          <View style={styles.cueList}>
            {ACTION_BASED_CUES.map((cue, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.cueOption,
                  selectedCue === cue.description && !customCue && styles.cueOptionSelected,
                ]}
                onPress={() => {
                  setSelectedCue(cue.description);
                  setCustomCue('');
                }}
              >
                <View style={styles.radioButton}>
                  {selectedCue === cue.description && !customCue && (
                    <View style={styles.radioButtonInner} />
                  )}
                </View>
                <Text style={styles.cueOptionText}>{cue.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.customCueButton}
            onPress={() => {
              setSelectedCue('');
            }}
          >
            <Ionicons name="add-circle-outline" size={20} color={ds.colors.primary.main} />
            <Text style={styles.customCueButtonText}>Create your own cue</Text>
          </TouchableOpacity>

          {!selectedCue && (
            <TextInput
              style={styles.customCueInput}
              placeholder="Describe your custom action cue..."
              placeholderTextColor={ds.colors.text.tertiary}
              value={customCue}
              onChangeText={(text) => {
                setCustomCue(text);
                setSelectedCue('');
              }}
            />
          )}
        </View>
      );
    }

    // Step 5: Review & Commitment
    if (step === 5) {
      return (
        <View>
          <View style={styles.commitmentIcon}>
            <Ionicons name="checkmark-circle-outline" size={64} color={ds.colors.primary.main} />
          </View>
          <Text style={styles.stepTitle}>Your Commitment</Text>
          <Text style={styles.stepSubtitle}>Review your personalized commitment statement</Text>

          {generatingCommitment ? (
            <View style={styles.commitmentBox}>
              <ActivityIndicator size="large" color={ds.colors.primary.main} />
              <Text style={styles.generatingText}>Crafting your commitment...</Text>
            </View>
          ) : (
            <View style={styles.commitmentBox}>
              <Text style={styles.commitmentLabel}>YOUR COMMITMENT</Text>
              <Text style={styles.commitmentText}>{commitmentText}</Text>
            </View>
          )}

          <View style={styles.reviewSection}>
            <View style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewLabel}>YOUR VALUES</Text>
                <TouchableOpacity onPress={() => setStep(1)}>
                  <Ionicons name="create-outline" size={16} color={ds.colors.primary.main} />
                </TouchableOpacity>
              </View>
              <View style={styles.valueTagsRow}>
                {selectedValues.map(value => (
                  <View key={value} style={styles.valueTag}>
                    <Text style={styles.valueTagText}>{value}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewLabel}>YOUR WHY</Text>
                <TouchableOpacity onPress={() => setStep(2)}>
                  <Ionicons name="create-outline" size={16} color={ds.colors.primary.main} />
                </TouchableOpacity>
              </View>
              <Text style={styles.reviewText}>{whyText}</Text>
            </View>

            <View style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewLabel}>YOUR CUE</Text>
                <TouchableOpacity onPress={() => setStep(4)}>
                  <Ionicons name="create-outline" size={16} color={ds.colors.primary.main} />
                </TouchableOpacity>
              </View>
              <Text style={styles.reviewText}>{customCue || selectedCue}</Text>
            </View>
          </View>
        </View>
      );
    }

    return null;
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Close Button */}
          <Pressable style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color={ds.colors.text.secondary} />
          </Pressable>

          {/* Progress Bar */}
          {step > 0 && renderProgressBar()}

          {/* Back Button */}
          {step > 0 && (
            <Pressable style={styles.backButton} onPress={handleBack}>
              <Ionicons name="chevron-back" size={20} color={ds.colors.text.secondary} />
              <Text style={styles.backButtonText}>Back</Text>
            </Pressable>
          )}

          {/* Content */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {renderStep()}

            {/* Bottom spacing for button */}
            <View style={{ height: 100 }} />
          </ScrollView>

          {/* Action Buttons */}
          {step > 0 && (
            <View style={styles.bottomButtonContainer}>
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={handleCancel}
                  disabled={loading}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.continueButton,
                    !canProceed() && styles.continueButtonDisabled,
                  ]}
                  onPress={handleNext}
                  disabled={!canProceed() || loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.continueButtonText}>
                      {step === 5 ? 'Save to Dashboard' : 'Continue'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.disclaimer}>
                BeAligned does not offer legal advice or therapy
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 900,
    height: '95%',
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius['3xl'],
    ...ds.shadows.lg,
  },
  closeButton: {
    position: 'absolute',
    top: ds.spacing[4],
    right: ds.spacing[4],
    zIndex: 10,
    padding: ds.spacing[2],
  },
  progressContainer: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    paddingHorizontal: ds.spacing[6],
    paddingTop: ds.spacing[6],
  },
  progressSegment: {
    flex: 1,
    height: 4,
    backgroundColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.full,
  },
  progressSegmentActive: {
    backgroundColor: ds.colors.primary.main,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ds.spacing[6],
    paddingTop: ds.spacing[4],
    gap: ds.spacing[1],
  },
  backButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: ds.spacing[6],
  },
  // Introduction (Step 0)
  introContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ds.spacing[16],
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[6],
  },
  introTitle: {
    fontSize: ds.typography.fontSize['3xl'].size,
    lineHeight: ds.typography.fontSize['3xl'].lineHeight,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
  },
  introSubtitle: {
    fontSize: ds.typography.fontSize.lg.size,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    paddingHorizontal: ds.spacing[8],
  },
  introBody: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[8],
    paddingHorizontal: ds.spacing[8],
  },
  primaryButton: {
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[10],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[6],
  },
  primaryButtonText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
  },
  taglineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  tagline: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  // Common step styles
  stepTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    lineHeight: ds.typography.fontSize['2xl'].lineHeight,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[3],
  },
  stepSubtitle: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[6],
  },
  // Values (Step 1)
  valueCounter: {
    backgroundColor: ds.colors.background.secondary,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[6],
    alignItems: 'center',
  },
  valueCounterText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  valueGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[6],
  },
  valueChip: {
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[5],
    borderRadius: ds.borderRadius.full,
    borderWidth: 1.5,
    borderColor: ds.colors.neutral[300],
    backgroundColor: ds.colors.background.primary,
  },
  valueChipSelected: {
    borderColor: ds.colors.primary.main,
    backgroundColor: ds.colors.primary.lightest,
  },
  valueChipText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  valueChipTextSelected: {
    color: ds.colors.primary.dark,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  customValuesDisplay: {
    marginTop: ds.spacing[4],
    paddingTop: ds.spacing[4],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  customValuesLabel: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    letterSpacing: 0.5,
    marginBottom: ds.spacing[2],
  },
  customValuesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  customValueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[2],
    paddingLeft: ds.spacing[4],
    paddingRight: ds.spacing[2],
    borderRadius: ds.borderRadius.full,
  },
  customValueChipText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.inverse,
    fontWeight: ds.typography.fontWeight.medium,
  },
  customValueRemove: {
    marginLeft: ds.spacing[1],
  },
  customValueContainer: {
    marginTop: ds.spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  customValueInput: {
    flex: 1,
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    paddingVertical: ds.spacing[3],
  },
  addValueButton: {
    backgroundColor: ds.colors.primary.main,
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
  },
  addValueButtonDisabled: {
    backgroundColor: ds.colors.neutral[200],
  },
  addValueButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
  },
  addValueButtonTextDisabled: {
    color: ds.colors.text.tertiary,
  },
  // Why Text (Step 2)
  whyInput: {
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.primary,
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: ds.spacing[2],
  },
  characterCount: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    textAlign: 'right',
    marginBottom: ds.spacing[6],
  },
  autofillHelper: {
    backgroundColor: ds.colors.background.secondary,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[6],
  },
  autofillTitle: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
    marginBottom: ds.spacing[2],
    letterSpacing: 0.5,
  },
  autofillExample: {
    fontSize: ds.typography.fontSize.sm.size,
    lineHeight: ds.typography.fontSize.sm.lineHeight,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
  },
  examplesContainer: {
    marginTop: ds.spacing[4],
  },
  examplesTitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[3],
  },
  exampleChip: {
    backgroundColor: ds.colors.background.secondary,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[3],
  },
  exampleText: {
    fontSize: ds.typography.fontSize.sm.size,
    lineHeight: ds.typography.fontSize.sm.lineHeight,
    color: ds.colors.text.secondary,
  },
  // Trigger Type (Step 3)
  triggerGrid: {
    gap: ds.spacing[4],
  },
  triggerCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 2,
    borderColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[4],
    backgroundColor: ds.colors.background.primary,
  },
  triggerCardSelected: {
    borderColor: ds.colors.primary.main,
    backgroundColor: ds.colors.primary.lightest,
  },
  triggerCardDisabled: {
    opacity: 0.5,
  },
  triggerIconCircle: {
    width: 48,
    height: 48,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: ds.spacing[4],
  },
  triggerCardContent: {
    flex: 1,
  },
  triggerCardTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[1],
  },
  triggerCardTitleDisabled: {
    color: ds.colors.text.tertiary,
  },
  triggerCardSubtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
  },
  triggerCardExample: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    fontStyle: 'italic',
  },
  // Time-based Cues (Step 4)
  cueList: {
    gap: ds.spacing[3],
    marginBottom: ds.spacing[6],
  },
  cueOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
    padding: ds.spacing[4],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.lg,
    backgroundColor: ds.colors.background.primary,
  },
  cueOptionSelected: {
    borderColor: ds.colors.primary.main,
    backgroundColor: ds.colors.primary.lightest,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: ds.borderRadius.full,
    borderWidth: 2,
    borderColor: ds.colors.neutral[400],
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.main,
  },
  cueOptionText: {
    flex: 1,
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  customCueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    paddingVertical: ds.spacing[3],
    marginBottom: ds.spacing[4],
  },
  customCueButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  customCueInput: {
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  // Review (Step 5)
  commitmentIcon: {
    alignItems: 'center',
    marginBottom: ds.spacing[4],
  },
  commitmentBox: {
    backgroundColor: ds.colors.primary.lightest,
    padding: ds.spacing[6],
    borderRadius: ds.borderRadius.xl,
    marginBottom: ds.spacing[6],
  },
  commitmentLabel: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
    marginBottom: ds.spacing[3],
    letterSpacing: 0.5,
  },
  commitmentText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight * 1.5,
    color: ds.colors.text.primary,
  },
  generatingText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginTop: ds.spacing[3],
    fontStyle: 'italic',
  },
  reviewSection: {
    gap: ds.spacing[4],
  },
  reviewItem: {
    backgroundColor: ds.colors.background.secondary,
    padding: ds.spacing[5],
    borderRadius: ds.borderRadius.lg,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[3],
  },
  reviewLabel: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
    letterSpacing: 0.5,
  },
  reviewText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.primary,
  },
  valueTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  valueTag: {
    backgroundColor: ds.colors.primary.lightest,
    paddingVertical: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    borderRadius: ds.borderRadius.full,
    borderWidth: 1,
    borderColor: ds.colors.primary.light,
  },
  valueTagText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.dark,
  },
  // Anchor Naming (Step 5)
  namingHelper: {
    backgroundColor: ds.colors.primary.lightest,
    padding: ds.spacing[5],
    borderRadius: ds.borderRadius.lg,
    marginTop: ds.spacing[6],
  },
  namingHelperTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[3],
  },
  namingHelperText: {
    fontSize: ds.typography.fontSize.sm.size,
    lineHeight: ds.typography.fontSize.sm.lineHeight * 1.5,
    color: ds.colors.text.secondary,
  },
  anchorNameDisplay: {
    backgroundColor: ds.colors.primary.lightest,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[4],
  },
  anchorNameLabel: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
    marginBottom: ds.spacing[2],
    letterSpacing: 0.5,
  },
  anchorNameText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
  },
  // Bottom Button
  bottomButtonContainer: {
    padding: ds.spacing[6],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
    backgroundColor: ds.colors.background.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[2],
  },
  cancelButton: {
    flex: 1,
    borderWidth: 2,
    borderColor: ds.colors.neutral[300],
    backgroundColor: ds.colors.background.primary,
    paddingVertical: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
  },
  continueButton: {
    flex: 1,
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    alignItems: 'center',
  },
  continueButtonDisabled: {
    backgroundColor: ds.colors.neutral[300],
  },
  continueButtonText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
  },
  disclaimer: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    textAlign: 'center',
  },
});
