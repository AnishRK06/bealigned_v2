/**
 * Survey Management Panel
 *
 * Admin interface for managing survey templates, campaigns, and viewing responses.
 * Three-tab interface: Templates, Campaigns, Responses
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ds from '../../styles/design-system';
import SurveyTemplatesTab from './SurveyTemplatesTab';
import SurveyCampaignsTab from './SurveyCampaignsTab';
import SurveyResponsesPanel from './SurveyResponsesPanel';

type SurveyTab = 'templates' | 'campaigns' | 'responses';

export default function SurveyManagementPanel() {
  const [activeTab, setActiveTab] = useState<SurveyTab>('templates');

  const tabs: { id: SurveyTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'templates', label: 'Templates', icon: 'document-text' },
    { id: 'campaigns', label: 'Campaigns', icon: 'megaphone' },
    { id: 'responses', label: 'Responses', icon: 'analytics' },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'templates':
        return <SurveyTemplatesTab />;
      case 'campaigns':
        return <SurveyCampaignsTab />;
      case 'responses':
        return <SurveyResponsesPanel />;
      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Survey Management</Text>
        <Text style={styles.subtitle}>
          Manage survey templates, campaigns, and view user responses
        </Text>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.id}
            style={[
              styles.tab,
              activeTab === tab.id && styles.activeTab,
            ]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Ionicons
              name={tab.icon}
              size={20}
              color={activeTab === tab.id ? ds.colors.primary.main : ds.colors.neutral[500]}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === tab.id && styles.activeTabLabel,
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Tab Content */}
      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {renderTabContent()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    marginBottom: ds.spacing[5],
  },
  title: {
    fontSize: ds.typography.fontSize['2xl'].size,
    lineHeight: ds.typography.fontSize['2xl'].lineHeight,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.neutral[900],
    marginBottom: ds.spacing[2],
  },
  subtitle: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.neutral[600],
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
    marginBottom: ds.spacing[4],
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: ds.spacing[2],
  },
  activeTab: {
    borderBottomColor: ds.colors.primary.main,
  },
  tabLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.neutral[500],
  },
  activeTabLabel: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: ds.spacing[6],
  },
});
