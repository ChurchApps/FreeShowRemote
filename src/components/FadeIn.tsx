import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';

import { motion, useReducedMotion } from '../theme/motion';

/** Fades children in with a small rise. `index` staggers siblings; keep lists to a handful of items. */
const FadeIn: React.FC<{ children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }> = ({
  children,
  index = 0,
  style,
}) => {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    Animated.timing(value, {
      toValue: 1,
      duration: motion.duration.base,
      delay: Math.min(index, 5) * motion.stagger,
      easing: motion.easing.out,
      useNativeDriver: true,
    }).start();
  }, [index, reduced, value]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: value,
          transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [motion.enterOffset, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

export default FadeIn;
