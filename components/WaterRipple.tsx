import React, { useEffect, useRef } from 'react'
import { View, StyleSheet, Animated } from 'react-native'

interface WaterRippleProps {
  size?: number
  color?: string
  duration?: number
  ringCount?: number
  delay?: number
}

interface RippleRingProps {
  size: number
  color: string
  duration: number
  delay: number
  index: number
  ringCount: number
}

function RippleRing({ size, color, duration, delay, index, ringCount }: RippleRingProps) {
  const scaleAnim = useRef(new Animated.Value(0.1)).current
  const opacityAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const animate = () => {
      // Reset values
      scaleAnim.setValue(0.1)
      opacityAnim.setValue(0)

      // Opacity varies by ring index - newer rings are more visible
      const maxOpacity = 0.6 - (index * 0.12)

      Animated.sequence([
        // Fade in quickly and start expanding
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: 0.3,
            duration: duration * 0.1,
            useNativeDriver: false,
          }),
          Animated.timing(opacityAnim, {
            toValue: maxOpacity,
            duration: duration * 0.1,
            useNativeDriver: false,
          }),
        ]),
        // Expand and fade out
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: duration * 0.9,
            useNativeDriver: false,
          }),
          Animated.timing(opacityAnim, {
            toValue: 0,
            duration: duration * 0.9,
            useNativeDriver: false,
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
  }, [scaleAnim, opacityAnim, duration, delay, index])

  return (
    <Animated.View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: color,
          left: -size / 2,
          top: -size / 2,
          transform: [{ scale: scaleAnim }],
          opacity: opacityAnim,
        },
      ]}
    />
  )
}

export default function WaterRipple({
  size = 150,
  color = 'rgba(94, 195, 234, 0.4)',
  duration = 4000,
  ringCount = 4,
  delay = 0,
}: WaterRippleProps) {
  const rings = Array.from({ length: ringCount }, (_, i) => {
    const ringDelay = delay + (i * duration) / ringCount
    return (
      <RippleRing
        key={i}
        size={size}
        color={color}
        duration={duration}
        delay={ringDelay}
        index={i}
        ringCount={ringCount}
      />
    )
  })

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {rings}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
})
