import React, { useRef, useState } from 'react';
import { Animated, GestureResponderEvent, Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';

import { motion } from '../theme/motion';
import { tokens } from '../theme/tokens';
import { getDeviceType } from '../utils/navigationUtils';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scale?: number;
}

/** Pressable with a short scale-down on touch, quick in and slightly slower out. */
const PressScale: React.FC<PressScaleProps> = ({ style, scale = motion.pressScale, onPressIn, onPressOut, onFocus, onBlur, children, ...rest }) => {
  const [focused, setFocused] = useState(false);
  const isTV = getDeviceType().isTV;
  const value = useRef(new Animated.Value(1)).current;

  const to = (toValue: number) =>
    Animated.timing(value, {
      toValue,
      duration: toValue === 1 ? motion.pressOutMs : motion.pressInMs,
      easing: motion.ease.out,
      useNativeDriver: true,
    }).start();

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
      onFocus={(e: any) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e: any) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[style, { transform: [{ scale: value }] }]}
    >
      {children as React.ReactNode}
      {isTV && focused && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: StyleSheet.flatten(style)?.borderRadius ?? tokens.radius.pill, borderWidth: 3, borderColor: tokens.color.accent },
          ]}
        />
      )}
    </AnimatedPressable>
  );
};

export default PressScale;
