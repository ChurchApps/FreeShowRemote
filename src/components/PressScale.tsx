import React, { useRef } from 'react';
import { Animated, GestureResponderEvent, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';

import { motion } from '../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scale?: number;
}

/** Pressable with a barely visible, short scale-down on touch. */
const PressScale: React.FC<PressScaleProps> = ({ style, scale = motion.pressScale, onPressIn, onPressOut, ...rest }) => {
  const value = useRef(new Animated.Value(1)).current;

  const to = (toValue: number) =>
    Animated.timing(value, { toValue, duration: motion.pressMs, useNativeDriver: true }).start();

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        to(scale);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale: value }] }]}
    />
  );
};

export default PressScale;
