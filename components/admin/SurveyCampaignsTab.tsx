/**
 * Survey Campaigns Tab
 *
 * Placeholder component - to be implemented
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import ds from '../../styles/design-system';

export default function SurveyCampaignsTab() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Survey Campaigns</Text>
      <Text style={styles.subtitle}>Campaign management coming soon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[6],
  },
  title: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.neutral[900],
    marginBottom: ds.spacing[2],
  },
  subtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.neutral[600],
  },
});
