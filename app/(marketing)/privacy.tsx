import React from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import NavigationHeader from '../../components/NavigationHeader'
import PrivacyPolicy from '../../components/PrivacyPolicy'

export default function PrivacyPage() {
  return (
    <SafeAreaView style={styles.container}>
      <NavigationHeader activeLink="privacy" />
      <PrivacyPolicy />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
})
