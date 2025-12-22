import React, { useState } from 'react'
import { View, Text, Pressable, StyleSheet, useWindowDimensions, Image, Modal } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import ds from '../styles/design-system'

interface NavigationHeaderProps {
  activeLink?: 'home' | 'why-it-works' | 'our-story' | 'another-way' | 'faq' | 'contact'
}

export default function NavigationHeader({ activeLink }: NavigationHeaderProps) {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024  // Changed from 768 to 1024 to better detect mobile
  const [menuOpen, setMenuOpen] = useState(false)

  const handleNavigation = (path: string) => {
    setMenuOpen(false)
    router.push(path as any)
  }

  return (
    <>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Pressable style={styles.logo} onPress={() => router.push('/(marketing)')}>
            <Image
              source={require('../assets/bealigned_logo.avif')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </Pressable>

          {isDesktop ? (
            <View style={styles.nav}>
              <Pressable
                style={[styles.navLinkContainer, activeLink === 'home' && styles.navLinkContainerActive]}
                onPress={() => router.push('/(marketing)')}
              >
                <Text style={[styles.navLink, activeLink === 'home' && styles.navLinkActive]}>Home</Text>
              </Pressable>
              <Pressable
                style={[styles.navLinkContainer, activeLink === 'our-story' && styles.navLinkContainerActive]}
                onPress={() => router.push('/(marketing)/our-story')}
              >
                <Text style={[styles.navLink, activeLink === 'our-story' && styles.navLinkActive]}>Our Story</Text>
              </Pressable>
              <Pressable
                style={[styles.navLinkContainer, activeLink === 'why-it-works' && styles.navLinkContainerActive]}
                onPress={() => router.push('/(marketing)/why-it-works')}
              >
                <Text style={[styles.navLink, activeLink === 'why-it-works' && styles.navLinkActive]}>Why It Works</Text>
              </Pressable>
              <Pressable
                style={[styles.navLinkContainer, activeLink === 'another-way' && styles.navLinkContainerActive]}
                onPress={() => router.push('/(marketing)/another-way')}
              >
                <Text style={[styles.navLink, activeLink === 'another-way' && styles.navLinkActive]}>Another Way</Text>
              </Pressable>
              <Pressable
                style={[styles.navLinkContainer, activeLink === 'faq' && styles.navLinkContainerActive]}
                onPress={() => router.push('/(marketing)/faq')}
              >
                <Text style={[styles.navLink, activeLink === 'faq' && styles.navLinkActive]}>FAQ</Text>
              </Pressable>
              <Pressable
                style={[styles.navLinkContainer, activeLink === 'contact' && styles.navLinkContainerActive]}
                onPress={() => router.push('/(marketing)/contact')}
              >
                <Text style={[styles.navLink, activeLink === 'contact' && styles.navLinkActive]}>Contact</Text>
              </Pressable>
              <Pressable style={styles.signInButton} onPress={() => router.push('/(auth)/login')}>
                <Text style={styles.signInText}>Login</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={styles.hamburger} onPress={() => setMenuOpen(true)}>
              <Ionicons name="menu" size={28} color={ds.colors.text.primary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Mobile Menu Modal */}
      <Modal
        visible={menuOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMenuOpen(false)}>
          <View style={styles.mobileMenu}>
            <View style={styles.mobileMenuHeader}>
              <Text style={styles.mobileMenuTitle}>Menu</Text>
              <Pressable onPress={() => setMenuOpen(false)}>
                <Ionicons name="close" size={28} color={ds.colors.text.primary} />
              </Pressable>
            </View>

            <Pressable
              style={[styles.mobileNavLink, activeLink === 'home' && styles.mobileNavLinkActive]}
              onPress={() => handleNavigation('/(marketing)')}
            >
              <Text style={[styles.mobileNavLinkText, activeLink === 'home' && styles.mobileNavLinkTextActive]}>Home</Text>
            </Pressable>

            <Pressable
              style={[styles.mobileNavLink, activeLink === 'our-story' && styles.mobileNavLinkActive]}
              onPress={() => handleNavigation('/(marketing)/our-story')}
            >
              <Text style={[styles.mobileNavLinkText, activeLink === 'our-story' && styles.mobileNavLinkTextActive]}>Our Story</Text>
            </Pressable>

            <Pressable
              style={[styles.mobileNavLink, activeLink === 'why-it-works' && styles.mobileNavLinkActive]}
              onPress={() => handleNavigation('/(marketing)/why-it-works')}
            >
              <Text style={[styles.mobileNavLinkText, activeLink === 'why-it-works' && styles.mobileNavLinkTextActive]}>Why It Works</Text>
            </Pressable>

            <Pressable
              style={[styles.mobileNavLink, activeLink === 'another-way' && styles.mobileNavLinkActive]}
              onPress={() => handleNavigation('/(marketing)/another-way')}
            >
              <Text style={[styles.mobileNavLinkText, activeLink === 'another-way' && styles.mobileNavLinkTextActive]}>Another Way</Text>
            </Pressable>

            <Pressable
              style={[styles.mobileNavLink, activeLink === 'faq' && styles.mobileNavLinkActive]}
              onPress={() => handleNavigation('/(marketing)/faq')}
            >
              <Text style={[styles.mobileNavLinkText, activeLink === 'faq' && styles.mobileNavLinkTextActive]}>FAQ</Text>
            </Pressable>

            <Pressable
              style={[styles.mobileNavLink, activeLink === 'contact' && styles.mobileNavLinkActive]}
              onPress={() => handleNavigation('/(marketing)/contact')}
            >
              <Text style={[styles.mobileNavLinkText, activeLink === 'contact' && styles.mobileNavLinkTextActive]}>Contact</Text>
            </Pressable>

            <Pressable style={styles.mobileSignInButton} onPress={() => handleNavigation('/(auth)/login')}>
              <Text style={styles.mobileSignInText}>Login</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: ds.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
    position: 'relative',
    zIndex: 10,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ds.spacing[12],
    paddingVertical: ds.spacing[4],
    maxWidth: ds.containers.xl,
    width: '100%',
    alignSelf: 'center',
  },
  logo: {
    alignItems: 'center',
  },
  logoImage: {
    width: 150,
    height: 40,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 32,
  },
  navLinkContainer: {
    paddingBottom: ds.spacing[1],
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  navLinkContainerActive: {
    borderBottomColor: ds.colors.primary.main,
  },
  navLink: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  navLinkActive: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  signInButton: {
    backgroundColor: ds.colors.primary.dark,
    paddingHorizontal: ds.spacing[5],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
  },
  signInText: {
    color: ds.colors.text.inverse,
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  hamburger: {
    padding: ds.spacing[2],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  mobileMenu: {
    backgroundColor: ds.colors.background.primary,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: ds.spacing[6],
    paddingBottom: ds.spacing[8],
    paddingTop: ds.spacing[6],
  },
  mobileMenuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
    paddingBottom: ds.spacing[4],
  },
  mobileMenuTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  mobileNavLink: {
    paddingVertical: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[50],
  },
  mobileNavLinkActive: {
    backgroundColor: ds.colors.primary.lightest,
    marginHorizontal: -ds.spacing[6],
    paddingHorizontal: ds.spacing[6],
  },
  mobileNavLinkText: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  mobileNavLinkTextActive: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  mobileSignInButton: {
    backgroundColor: ds.colors.primary.dark,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[5],
    borderRadius: ds.borderRadius.md,
    marginTop: ds.spacing[6],
    alignItems: 'center',
  },
  mobileSignInText: {
    color: ds.colors.text.inverse,
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
})