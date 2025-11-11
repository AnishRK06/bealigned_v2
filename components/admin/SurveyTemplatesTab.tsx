/**
 * Survey Templates Tab
 *
 * Displays list of survey templates with CRUD operations
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ds from '../../styles/design-system';
import { supabase } from '../../lib/supabase';
import SurveyTemplateModal from './SurveyTemplateModal';

interface SurveyTemplate {
  id: string;
  name: string;
  title: string;
  description: string | null;
  questions: any[];
  requires_auth: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export default function SurveyTemplatesTab() {
  const [templates, setTemplates] = useState<SurveyTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<SurveyTemplate | null>(null);
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('survey_templates')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTemplates(data || []);
    } catch (error) {
      console.error('Error loading templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setSelectedTemplate(null);
    setShowModal(true);
  };

  const handleEdit = (template: SurveyTemplate) => {
    setSelectedTemplate(template);
    setShowModal(true);
  };

  const handleToggleActive = async (template: SurveyTemplate) => {
    try {
      const { error } = await supabase
        .from('survey_templates')
        .update({ is_active: !template.is_active })
        .eq('id', template.id);

      if (error) throw error;
      await loadTemplates();
    } catch (error) {
      console.error('Error toggling template status:', error);
    }
  };

  const handleDelete = async (template: SurveyTemplate) => {
    if (!confirm(`Are you sure you want to delete "${template.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('survey_templates')
        .delete()
        .eq('id', template.id);

      if (error) throw error;
      await loadTemplates();
    } catch (error) {
      console.error('Error deleting template:', error);
    }
  };

  const handleModalClose = async (saved: boolean) => {
    setShowModal(false);
    setSelectedTemplate(null);
    if (saved) {
      await loadTemplates();
    }
  };

  const toggleExpanded = (id: string) => {
    setExpandedTemplate(expandedTemplate === id ? null : id);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ds.colors.primary.main} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header Actions */}
      <View style={styles.headerActions}>
        <View>
          <Text style={styles.headerTitle}>Survey Templates</Text>
          <Text style={styles.headerSubtitle}>
            {templates.length} template{templates.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <Pressable style={styles.createButton} onPress={handleCreate}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.createButtonText}>Create Template</Text>
        </Pressable>
      </View>

      {/* Templates List */}
      {templates.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="document-text-outline" size={64} color={ds.colors.neutral[300]} />
          <Text style={styles.emptyTitle}>No Templates Yet</Text>
          <Text style={styles.emptyDescription}>
            Create your first survey template to get started
          </Text>
          <Pressable style={styles.createButton} onPress={handleCreate}>
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.createButtonText}>Create Template</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView style={styles.list}>
          {templates.map((template) => (
            <View key={template.id} style={styles.templateCard}>
              {/* Card Header */}
              <Pressable
                style={styles.cardHeader}
                onPress={() => toggleExpanded(template.id)}
              >
                <View style={styles.cardHeaderLeft}>
                  <View style={styles.cardTitleRow}>
                    <Text style={styles.templateName}>{template.name}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: template.is_active ? ds.colors.success : ds.colors.neutral[300] },
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {template.is_active ? 'Active' : 'Inactive'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.templateTitle}>{template.title}</Text>
                  {template.description && (
                    <Text style={styles.templateDescription} numberOfLines={2}>
                      {template.description}
                    </Text>
                  )}
                </View>
                <Ionicons
                  name={expandedTemplate === template.id ? 'chevron-up' : 'chevron-down'}
                  size={24}
                  color={ds.colors.neutral[500]}
                />
              </Pressable>

              {/* Card Stats */}
              <View style={styles.cardStats}>
                <View style={styles.stat}>
                  <Ionicons name="help-circle-outline" size={16} color={ds.colors.neutral[500]} />
                  <Text style={styles.statText}>{template.questions.length} questions</Text>
                </View>
                <View style={styles.stat}>
                  <Ionicons
                    name={template.requires_auth ? 'lock-closed' : 'lock-open'}
                    size={16}
                    color={ds.colors.neutral[500]}
                  />
                  <Text style={styles.statText}>
                    {template.requires_auth ? 'Auth Required' : 'Public'}
                  </Text>
                </View>
              </View>

              {/* Expanded Content */}
              {expandedTemplate === template.id && (
                <View style={styles.expandedContent}>
                  <Text style={styles.sectionLabel}>Questions:</Text>
                  {template.questions.map((q: any, idx: number) => (
                    <View key={idx} style={styles.questionItem}>
                      <Text style={styles.questionNumber}>Q{idx + 1}</Text>
                      <View style={styles.questionContent}>
                        <Text style={styles.questionText}>{q.question}</Text>
                        <Text style={styles.questionType}>{q.type}</Text>
                      </View>
                    </View>
                  ))}

                  {/* Actions */}
                  <View style={styles.actions}>
                    <Pressable
                      style={styles.actionButton}
                      onPress={() => handleEdit(template)}
                    >
                      <Ionicons name="create-outline" size={18} color={ds.colors.primary.main} />
                      <Text style={styles.actionButtonText}>Edit</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionButton}
                      onPress={() => handleToggleActive(template)}
                    >
                      <Ionicons
                        name={template.is_active ? 'pause-circle-outline' : 'play-circle-outline'}
                        size={18}
                        color={template.is_active ? ds.colors.warning : ds.colors.success}
                      />
                      <Text style={styles.actionButtonText}>
                        {template.is_active ? 'Deactivate' : 'Activate'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionButton}
                      onPress={() => handleDelete(template)}
                    >
                      <Ionicons name="trash-outline" size={18} color={ds.colors.danger} />
                      <Text style={[styles.actionButtonText, { color: ds.colors.danger }]}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      {/* Template Modal */}
      {showModal && (
        <SurveyTemplateModal
          visible={showModal}
          template={selectedTemplate}
          onClose={handleModalClose}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[6],
  },
  headerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[4],
  },
  headerTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.neutral[900],
  },
  headerSubtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[600],
    marginTop: ds.spacing[1],
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    borderRadius: 8,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[6],
  },
  emptyTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.neutral[900],
    marginTop: ds.spacing[4],
    marginBottom: ds.spacing[2],
  },
  emptyDescription: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.neutral[600],
    textAlign: 'center',
    marginBottom: ds.spacing[6],
  },
  list: {
    flex: 1,
  },
  templateCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    borderRadius: 12,
    marginBottom: ds.spacing[3],
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: ds.spacing[4],
  },
  cardHeaderLeft: {
    flex: 1,
    marginRight: ds.spacing[3],
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginBottom: ds.spacing[1],
  },
  templateName: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.neutral[900],
  },
  statusBadge: {
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    borderRadius: 12,
  },
  statusText: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#FFFFFF',
  },
  templateTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.neutral[700],
    marginBottom: ds.spacing[1],
  },
  templateDescription: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[600],
    lineHeight: ds.typography.fontSize.sm.lineHeight,
  },
  cardStats: {
    flexDirection: 'row',
    gap: ds.spacing[4],
    paddingHorizontal: ds.spacing[4],
    paddingBottom: ds.spacing[3],
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
  },
  statText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[600],
  },
  expandedContent: {
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
    padding: ds.spacing[4],
  },
  sectionLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.neutral[700],
    marginBottom: ds.spacing[2],
  },
  questionItem: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    marginBottom: ds.spacing[2],
    paddingBottom: ds.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
  },
  questionNumber: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.primary.main,
  },
  questionContent: {
    flex: 1,
  },
  questionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[900],
    marginBottom: ds.spacing[1],
  },
  questionType: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.neutral[500],
    fontStyle: 'italic',
  },
  actions: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    marginTop: ds.spacing[4],
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    borderRadius: 8,
  },
  actionButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[700],
  },
});
