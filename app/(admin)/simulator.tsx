/**
 * BeAligned Reflection Simulator - Admin UI
 *
 * Allows admins to run automated reflection scenarios through full 7-phase flows.
 * Creates real sessions with TEST: prefix for easy identification and review.
 */

import React, { useState } from 'react'
import { View, ScrollView, StyleSheet, Alert } from 'react-native'
import { Text, Button, Card, Chip, ActivityIndicator } from 'react-native-paper'
import { supabase } from '../../lib/supabase'

// Scenario options (must match Edge Function)
const SCENARIO_OPTIONS = [
  { key: "custody_driving", label: "Custody & Driving", description: "Ex refuses to drive kids, safety concerns" },
  { key: "adhd_support", label: "ADHD Support", description: "Co-parent refuses testing while son struggles" },
  { key: "schedule_conflict", label: "Schedule Conflict", description: "Pickup time changed without asking" },
]

const VERSION_OPTIONS = [
  { value: 2, label: "v2 (Old)" },
  { value: 3, label: "v3 (Current - Phase 6-7 Enhanced)" },
]

interface SimulationResult {
  ok: boolean
  session_id?: string
  title?: string
  version?: number
  user_email?: string
  steps_completed?: number
  final_phase?: string
  results?: any[]
  summary?: {
    scenario: string
    user: string
    phases_traversed: string[]
    total_exchanges: number
  }
  error?: string
}

export default function SimulatorScreen() {
  const [scenarioKey, setScenarioKey] = useState(SCENARIO_OPTIONS[0].key)
  const [version, setVersion] = useState(3)
  const [email, setEmail] = useState("ksmotomann@gmail.com")
  const [result, setResult] = useState<SimulationResult | null>(null)
  const [loading, setLoading] = useState(false)

  async function runSimulation() {
    setLoading(true)
    setResult(null)

    try {
      // Get admin key from environment
      const adminKey = process.env.EXPO_PUBLIC_ADMIN_EDGE_KEY
      if (!adminKey) {
        throw new Error("ADMIN_EDGE_KEY not configured")
      }

      // Call simulate-reflection Edge Function
      const { data, error } = await supabase.functions.invoke('simulate-reflection', {
        body: {
          scenarioKey,
          email,
          version
        },
        headers: {
          'x-admin-key': adminKey
        }
      })

      if (error) {
        throw error
      }

      setResult(data)

      // Show success alert
      if (data.ok) {
        Alert.alert(
          'Simulation Complete!',
          `Session "${data.title}" created with ${data.steps_completed} exchanges.\n\nSession ID: ${data.session_id}\n\nYou can now review this in the app.`,
          [{ text: 'OK' }]
        )
      }

    } catch (error: any) {
      console.error('Simulation error:', error)
      Alert.alert('Simulation Failed', error.message || String(error))
      setResult({
        ok: false,
        error: error.message || String(error)
      })
    } finally {
      setLoading(false)
    }
  }

  const selectedScenario = SCENARIO_OPTIONS.find(s => s.key === scenarioKey)
  const selectedVersion = VERSION_OPTIONS.find(v => v.value === version)

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text variant="headlineMedium" style={styles.title}>
          🧪 Reflection Simulator
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Run automated 7-phase reflection scenarios to test v2 vs v3 behavior
        </Text>
      </View>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Scenario</Text>
          <View style={styles.chipContainer}>
            {SCENARIO_OPTIONS.map(scenario => (
              <Chip
                key={scenario.key}
                selected={scenarioKey === scenario.key}
                onPress={() => setScenarioKey(scenario.key)}
                style={styles.chip}
              >
                {scenario.label}
              </Chip>
            ))}
          </View>
          {selectedScenario && (
            <Text variant="bodySmall" style={styles.description}>
              {selectedScenario.description}
            </Text>
          )}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Version</Text>
          <View style={styles.chipContainer}>
            {VERSION_OPTIONS.map(v => (
              <Chip
                key={v.value}
                selected={version === v.value}
                onPress={() => setVersion(v.value)}
                style={styles.chip}
              >
                {v.label}
              </Chip>
            ))}
          </View>
          {version === 3 && (
            <Text variant="bodySmall" style={styles.description}>
              ✨ Includes Phase 6-7 enhancements: three-why recap, invitational language, co-authoring pattern
            </Text>
          )}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>User Email</Text>
          <Text variant="bodyMedium" style={styles.emailText}>{email}</Text>
          <Text variant="bodySmall" style={styles.description}>
            Session will be created under this user with TEST: prefix
          </Text>
        </Card.Content>
      </Card>

      <Button
        mode="contained"
        onPress={runSimulation}
        loading={loading}
        disabled={loading}
        style={styles.runButton}
        icon="play-circle"
      >
        {loading ? 'Running Simulation...' : 'Run Simulation'}
      </Button>

      {result && (
        <Card style={[styles.card, result.ok ? styles.successCard : styles.errorCard]}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              {result.ok ? '✅ Success' : '❌ Error'}
            </Text>

            {result.ok && result.summary ? (
              <View style={styles.resultContainer}>
                <Text variant="bodyMedium" style={styles.resultLabel}>Session Title:</Text>
                <Text variant="bodyLarge" style={styles.resultValue}>{result.title}</Text>

                <Text variant="bodyMedium" style={[styles.resultLabel, styles.marginTop]}>
                  Session ID:
                </Text>
                <Text variant="bodySmall" style={styles.resultValue}>{result.session_id}</Text>

                <Text variant="bodyMedium" style={[styles.resultLabel, styles.marginTop]}>
                  Steps Completed:
                </Text>
                <Text variant="bodyLarge" style={styles.resultValue}>{result.steps_completed}</Text>

                <Text variant="bodyMedium" style={[styles.resultLabel, styles.marginTop]}>
                  Final Phase:
                </Text>
                <Text variant="bodyLarge" style={styles.resultValue}>{result.final_phase}</Text>

                <Text variant="bodyMedium" style={[styles.resultLabel, styles.marginTop]}>
                  Phases Traversed:
                </Text>
                <Text variant="bodySmall" style={styles.resultValue}>
                  {result.summary.phases_traversed.join(' → ')}
                </Text>

                <View style={styles.detailsContainer}>
                  <Text variant="bodySmall" style={styles.detailsHeader}>
                    Step-by-step Results:
                  </Text>
                  {result.results?.map((step: any, i: number) => (
                    <View key={i} style={styles.stepContainer}>
                      <Text variant="bodySmall" style={styles.stepNumber}>
                        Step {step.step}: {step.phase}
                      </Text>
                      <Text variant="bodySmall" style={styles.stepUser}>
                        👤 User: {step.user.substring(0, 60)}...
                      </Text>
                      <Text variant="bodySmall" style={styles.stepAssistant}>
                        🤖 AI: {step.assistant.substring(0, 100)}...
                      </Text>
                      {step.metadata?.readiness && (
                        <Text variant="bodySmall" style={styles.stepMeta}>
                          Readiness: {step.metadata.readiness.toFixed(2)}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              <Text variant="bodyMedium" style={styles.errorText}>{result.error}</Text>
            )}
          </Card.Content>
        </Card>
      )}

      <View style={styles.footer}>
        <Text variant="bodySmall" style={styles.footerText}>
          💡 Tip: After running, find the session in your chat list with the TEST: prefix to review the full conversation.
        </Text>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    color: '#666',
  },
  card: {
    margin: 16,
    marginBottom: 8,
  },
  successCard: {
    borderColor: '#4caf50',
    borderWidth: 2,
  },
  errorCard: {
    borderColor: '#f44336',
    borderWidth: 2,
  },
  sectionTitle: {
    fontWeight: 'bold',
    marginBottom: 12,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    marginRight: 8,
    marginBottom: 8,
  },
  description: {
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  emailText: {
    fontFamily: 'monospace',
    backgroundColor: '#f0f0f0',
    padding: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  runButton: {
    margin: 16,
    marginTop: 8,
    paddingVertical: 8,
  },
  resultContainer: {
    marginTop: 8,
  },
  resultLabel: {
    fontWeight: '600',
    color: '#666',
  },
  resultValue: {
    marginTop: 4,
    marginBottom: 8,
  },
  marginTop: {
    marginTop: 16,
  },
  errorText: {
    color: '#f44336',
    fontFamily: 'monospace',
  },
  detailsContainer: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
  },
  detailsHeader: {
    fontWeight: 'bold',
    marginBottom: 12,
  },
  stepContainer: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  stepNumber: {
    fontWeight: 'bold',
    marginBottom: 4,
  },
  stepUser: {
    color: '#1976d2',
    marginBottom: 4,
  },
  stepAssistant: {
    color: '#388e3c',
    marginBottom: 4,
  },
  stepMeta: {
    color: '#666',
    fontSize: 11,
  },
  footer: {
    padding: 20,
    paddingTop: 8,
  },
  footerText: {
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
})
