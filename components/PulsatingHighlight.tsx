import React, { useEffect, useRef, useState } from 'react'
import { View, StyleSheet, Animated, LayoutChangeEvent } from 'react-native'

interface PulsatingHighlightProps {
  children: React.ReactNode
  color?: string
  ringCount?: number
  scale?: number
  duration?: number
  borderRadius?: number
  outline?: boolean
  borderWidth?: number
}

interface ShapeRingProps {
  color: string
  width: number
  height: number
  borderRadius: number
  scale: number
  duration: number
  delay: number
  outline?: boolean
  borderWidth?: number
}

function PulsatingShapeRing({ color, width, height, borderRadius, scale, duration, delay, outline = false, borderWidth = 2 }: ShapeRingProps) {
  const scaleAnim = useRef(new Animated.Value(0.3)).current // Start much smaller for smoother loop
  const opacityAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const animate = () => {
      // Reset values - start invisible and small
      scaleAnim.setValue(0.3) // Start at 30% of object size
      opacityAnim.setValue(0) // Start invisible

      // Create layered opacity effect based on delay (newer waves are darker)
      const ringIndex = delay / (duration / 3) // Assumes 3 rings
      const maxOpacity = 0.5 - (ringIndex * 0.1) // First ring: 0.5, second: 0.4, third: 0.3

      // Create the pulsating animation with smooth fade in/out
      Animated.sequence([
        // Fade in quickly at the beginning
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: scale * 0.4, // Expand to 40% of final size
            duration: duration * 0.15, // 15% of total duration
            useNativeDriver: false,
            easing: (t) => t * t, // Ease in
          }),
          Animated.timing(opacityAnim, {
            toValue: maxOpacity,
            duration: duration * 0.15,
            useNativeDriver: false,
            easing: (t) => t * t,
          }),
        ]),
        // Then expand and fade out
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: scale, // Expand to target scale
            duration: duration * 0.85, // 85% of total duration
            useNativeDriver: false,
            easing: (t) => 1 - Math.pow(1 - t, 3), // Ease out cubic
          }),
          Animated.timing(opacityAnim, {
            toValue: 0, // Fade to transparent
            duration: duration * 0.85,
            useNativeDriver: false,
            easing: (t) => 1 - Math.pow(1 - t, 3),
          }),
        ]),
      ]).start(() => {
        // Loop the animation
        animate()
      })
    }

    // Start animation with delay
    const timer = setTimeout(() => {
      animate()
    }, delay)

    return () => clearTimeout(timer)
  }, [scaleAnim, opacityAnim, scale, duration, delay])

  const ringStyle = {
    position: 'absolute' as const,
    width: width,
    height: height,
    backgroundColor: outline ? 'transparent' : color,
    borderWidth: outline ? borderWidth : 0,
    borderColor: outline ? color : 'transparent',
    borderRadius: width * 0.5, // Elliptical shape
    left: -width / 2,
    top: -height / 2,
    transform: [{ scaleX: scaleAnim }, { scaleY: scaleAnim }],
    opacity: opacityAnim,
  }

  return (
    <Animated.View style={ringStyle} />
  )
}

export default function PulsatingHighlight({
  children,
  color = 'rgba(0,150,255,0.3)',
  ringCount = 3,
  scale = 2.0,
  duration = 2400, // Duration in milliseconds for React Native
  borderRadius = 16,
  outline = false,
  borderWidth = 2
}: PulsatingHighlightProps) {
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setDimensions({ width, height })
  }

  const rings = Array.from({ length: ringCount }, (_, index) => {
    const delay = (duration / ringCount) * index

    return (
      <PulsatingShapeRing
        key={index}
        color={color}
        width={dimensions.width}
        height={dimensions.height}
        borderRadius={borderRadius}
        scale={scale}
        duration={duration}
        delay={delay}
        outline={outline}
        borderWidth={borderWidth}
      />
    )
  })

  return (
    <View style={styles.container}>
      <View style={styles.content} onLayout={onLayout}>
        {children}
      </View>
      {dimensions.width > 0 && dimensions.height > 0 && (
        <View style={[styles.rings, {
          left: dimensions.width / 2,
          top: dimensions.height / 2
        }]}>
          {rings}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  rings: {
    position: 'absolute',
    width: 0,
    height: 0,
    pointerEvents: 'none',
    zIndex: 10, // Higher z-index to appear on top as translucent overlay
  },
  content: {
    zIndex: 1,
    position: 'relative',
  },
})