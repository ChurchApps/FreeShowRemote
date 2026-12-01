import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleProp, ViewStyle } from 'react-native';

/** One-time entrance for the first launch: a short fade with a small rise, staggered by `index`. */
const Reveal: React.FC<{ children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }> = ({
  children,
  index = 0,
  style,
}) => {
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (cancelled) return;
      if (reduced) {
        value.setValue(1);
        return;
      }
      Animated.timing(value, {
        toValue: 1,
        duration: 240,
        delay: index * 45,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [index, value]);

  return (
    <Animated.View
      style={[
        style,
        { opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
};

export default Reveal;
