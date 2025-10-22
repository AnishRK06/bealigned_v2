import { View, Text, StyleSheet, Platform } from 'react-native'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import ds from '../styles/design-system'

interface ChatVersion {
  version: number
  display_name: string
  is_enabled: boolean
  is_default: boolean
}

interface Props {
  currentVersion: number
  onVersionChange: (version: number) => void
}

export function CompactVersionSelector({ currentVersion, onVersionChange }: Props) {
  const [versions, setVersions] = useState<ChatVersion[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadEnabledVersions()
  }, [])

  const loadEnabledVersions = async () => {
    try {
      console.log('🔍 CompactVersionSelector: Loading enabled versions...')
      const { data, error } = await supabase
        .from('chat_versions')
        .select('version, display_name, is_enabled, is_default')
        .eq('is_enabled', true)
        .order('version')

      console.log('🔍 CompactVersionSelector: Query result:', { data, error })

      if (!error && data) {
        console.log('✅ CompactVersionSelector: Loaded versions:', data)
        setVersions(data)
      } else if (error) {
        console.error('❌ CompactVersionSelector: Error loading versions:', error)
      }
    } catch (err) {
      console.error('❌ CompactVersionSelector: Failed to load enabled versions:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading || versions.length === 0) {
    console.log('🔍 CompactVersionSelector: Not rendering -', { loading, versionsCount: versions.length })
    return null
  }

  const currentVersionName = versions.find(v => v.version === currentVersion)?.display_name || `v${currentVersion}`
  console.log('✅ CompactVersionSelector: Rendering with', { currentVersion, currentVersionName, versionsCount: versions.length })

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Chat Version</Text>
      {Platform.OS === 'web' ? (
        <select
          value={currentVersion}
          onChange={(e) => onVersionChange(parseInt(e.target.value))}
          style={{
            padding: '8px 12px',
            fontSize: 14,
            fontWeight: '600',
            color: ds.colors.primary.main,
            backgroundColor: ds.colors.background.primary,
            border: `1px solid ${ds.colors.neutral[300]}`,
            borderRadius: ds.borderRadius.md,
            cursor: 'pointer',
            outline: 'none',
          }}
        >
          {versions.map((v) => (
            <option key={v.version} value={v.version}>
              v{v.version} - {v.display_name}
            </option>
          ))}
        </select>
      ) : (
        // Mobile fallback - show current version as text (picker would be more complex)
        <View style={styles.mobileBadge}>
          <Text style={styles.mobileText}>{currentVersionName}</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  label: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.secondary,
  },
  mobileBadge: {
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    backgroundColor: ds.colors.primary.lightest,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
  },
  mobileText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
  },
})
