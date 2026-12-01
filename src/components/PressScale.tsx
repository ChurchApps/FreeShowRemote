import React, { useRef } from 'react';
import { Animated, GestureResponderEvent, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';

import { motion, useReducedMotion } from '../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scale?: number;
}

/** Pressable that gives a quick, light scale-down on touch and springs back on release. */
const PressScale: React.FC<PressScaleProps> = ({ style, scale = motion.pressScale, onPressIn, onPressOut, ...rest }) => {
  const value = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();

  const to = (toValue: number) =>
    Animated.spring(value, { toValue, useNativeDriver: true, ...motion.spring.press }).start();

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        if (!reduced) to(scale);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        if (!reduced) to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale: value }] }]}
    />
  );
};

export default PressScale;
