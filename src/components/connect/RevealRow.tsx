import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { tokens } from '../../theme/tokens';
import { motion } from '../../theme/motion';

interface RevealRowProps {
  /** False for rows already present when the screen opened: they render in place with no entrance. */
  animate: boolean;
  children: React.ReactNode;
}

/** Fades a newly found row up into place, with a soft pink wash that fades out behind it. */
const RevealRow: React.FC<RevealRowProps> = ({ animate, children }) => {
  const reduced = useReduceMotion();
  const enter = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const wash = useRef(new Animated.Value(animate ? 1 : 0)).current;

  useEffect(() => {
    if (!animate) return;
    if (reduced) {
      enter.setValue(1);
      wash.setValue(0);
      return;
    }
    const run = Animated.parallel([
      Animated.timing(enter, { toValue: 1, duration: motion.duration.enter, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(wash, { toValue: 0, duration: motion.duration.settle, easing: motion.ease.out, useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [animate, reduced, enter, wash]);

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
      }}
    >
      <View>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: wash }]} pointerEvents="none">
          <LinearGradient
            colors={[`${tokens.color.accent}22`, `${tokens.color.accent}00`]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.75, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        {children}
      </View>
    </Animated.View>
  );
};

export default React.memo(RevealRow);
