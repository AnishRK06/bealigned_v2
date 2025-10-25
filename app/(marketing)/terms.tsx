import React from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import NavigationHeader from '../../components/NavigationHeader'
import TermsAndConditions from '../../components/TermsAndConditions'

export default function TermsPage() {
  return (
    <SafeAreaView style={styles.container}>
      <NavigationHeader activeLink="terms" />
      <TermsAndConditions />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
})
