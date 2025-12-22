import React, { useState, useEffect } from 'react'
import { View, StyleSheet, Platform, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import ds from '../styles/design-system'

interface AnimatedWaveHeroProps {
  children: React.ReactNode
  style?: any
  baseColors?: string[]
  sunriseEffect?: boolean
}

export default function AnimatedWaveHero({
  children,
  style,
  baseColors = ds.gradients.hero,
  sunriseEffect = false,
}: AnimatedWaveHeroProps) {
  // Unique animation ID that changes on mount to force CSS animation restart
  const [animId, setAnimId] = useState(() => Date.now())

  // Mobile detection for reduced wave amplitude
  const { width } = useWindowDimensions()
  const isMobile = width < 768

  // Wave displacement values - no movement on mobile for stable appearance
  const wave1Displacement = isMobile ? '0' : '-12px'
  const wave2Displacement = isMobile ? '0' : '-20px'

  // Wave paths - flatter on mobile (Y variance: 50px vs 160px)
  const wave1Path = isMobile
    ? "M0,200 C160,220,320,180,480,210 C640,230,800,175,960,200 C1120,225,1280,175,1440,195 C1600,220,1760,180,1920,200 L1920,320 L0,320 Z"
    : "M0,160 C160,200,320,120,480,180 C640,240,800,100,960,160 C1120,220,1280,80,1440,140 C1600,200,1760,120,1920,160 L1920,320 L0,320 Z"
  const wave2Path = isMobile
    ? "M0,210 C160,190,320,220,480,200 C640,180,800,225,960,205 C1120,185,1280,225,1440,200 C1600,180,1760,220,1920,205 L1920,320 L0,320 Z"
    : "M0,200 C160,160,320,240,480,180 C640,120,800,260,960,200 C1120,140,1280,260,1440,180 C1600,120,1760,240,1920,200 L1920,320 L0,320 Z"

  useEffect(() => {
    // Generate new animation ID on mount to restart animations
    setAnimId(Date.now())
  }, [])

  // For native platforms, use LinearGradient
  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.container, style]}>
        <LinearGradient
          colors={baseColors}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        {sunriseEffect && (
          <LinearGradient
            colors={['rgba(245, 168, 147, 0.65)', 'rgba(255, 180, 160, 0.5)', 'rgba(255, 200, 180, 0.35)', 'transparent']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.6, y: 0.5 }}
          />
        )}
        <View style={styles.content}>
          {children}
        </View>
      </View>
    )
  }

  // For web, use CSS animations
  return (
    <View style={[styles.container, style]}>
      {/* Background gradient */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: `linear-gradient(135deg, ${baseColors[0]} 0%, ${baseColors[1]} 50%, ${baseColors[2]} 100%)`,
          zIndex: 0,
        }}
      />

      {/* Sunrise effect - coral glow concentrated at top, extending down left side */}
      {sunriseEffect && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'radial-gradient(ellipse 100% 50% at 0% 0%, rgba(245, 168, 147, 0.65) 0%, rgba(255, 180, 160, 0.5) 25%, rgba(255, 200, 180, 0.35) 40%, transparent 60%)',
            zIndex: 0,
          }}
        />
      )}
      
      {/* Animated wave layers */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          overflow: 'hidden',
          zIndex: 1,
        }}
      >
        {/* Wave Layer 1 */}
        <svg
          style={{
            position: 'absolute',
            width: '200%',
            height: '100%',
            left: '-50%',
            animation: `wave1-${animId} 10s linear infinite`,
          }}
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`wave1-gradient-${animId}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.15)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#wave1-gradient-${animId})`}
            d={wave1Path}
          />
        </svg>

        {/* Wave Layer 2 */}
        <svg
          style={{
            position: 'absolute',
            width: '200%',
            height: '100%',
            left: '-50%',
            animation: `wave2-${animId} 14s linear -3s infinite`,
          }}
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`wave2-gradient-${animId}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.12)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#wave2-gradient-${animId})`}
            d={wave2Path}
          />
        </svg>

      </div>

      {/* CSS Animations - using dynamic names to force restart on navigation */}
      <style>{`
        @keyframes wave1-${animId} {
          0% {
            transform: translateX(0) translateY(0);
          }
          50% {
            transform: translateX(-25%) translateY(${wave1Displacement});
          }
          100% {
            transform: translateX(0) translateY(0);
          }
        }

        @keyframes wave2-${animId} {
          0% {
            transform: translateX(0) translateY(0);
          }
          50% {
            transform: translateX(20%) translateY(${wave2Displacement});
          }
          100% {
            transform: translateX(0) translateY(0);
          }
        }

        /* Shimmer effect */
        @keyframes shimmer-${animId} {
          0% {
            background-position: -1000px 0;
          }
          100% {
            background-position: 1000px 0;
          }
        }
      `}</style>

      {/* Shimmer overlay */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.05) 50%, transparent 100%)',
          backgroundSize: '1000px 100%',
          animation: `shimmer-${animId} 8s linear infinite`,
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      {/* Content */}
      <View style={styles.content}>
        {children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  content: {
    position: 'relative',
    zIndex: 3,
  },
})