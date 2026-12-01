import { useEffect, useRef } from 'react'
import { Animated } from 'react-native'
import { useReducedMotion } from '../../theme/motion'

/** Returns an animated style that shakes once (+-3px, ~250ms) each time `token` changes to a new non-zero value. */
export const useShake = (token: number) => {
  const value = useRef(new Animated.Value(0)).current
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!token || reduced) return
    Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 50, useNativeDriver: true }),
      Animated.timing(value, { toValue: -1, duration: 90, useNativeDriver: true }),
      Animated.timing(value, { toValue: 1, duration: 70, useNativeDriver: true }),
      Animated.timing(value, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start()
  }, [token, reduced, value])

  return { transform: [{ translateX: value.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] }) }] }
}
