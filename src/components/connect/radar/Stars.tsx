import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { RadarGeometry } from './layout';
import { motion } from '../../../theme/motion';

const CYCLE_MS = 2800;

/** Faint twinkling stars. Two shared values drive every star, so the cost is two animations, not twelve. */
const Stars: React.FC<{ active: boolean; geometry: RadarGeometry }> = ({ active, geometry }) => {
  const center = geometry.stage / 2;
  const groups = useRef([new Animated.Value(0), new Animated.Value(0)]).current;

  useEffect(() => {
    if (!active) {
      const fades = groups.map(group =>
        Animated.timing(group, { toValue: 0, duration: motion.duration.enter, easing: motion.ease.out, useNativeDriver: true })
      );
      Animated.parallel(fades).start();
      return () => fades.forEach(fade => fade.stop());
    }

    const loops: Animated.CompositeAnimation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    groups.forEach((group, index) => {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(group, { toValue: 0.7, duration: CYCLE_MS / 2, easing: motion.loop, useNativeDriver: true }),
          Animated.timing(group, { toValue: 0, duration: CYCLE_MS / 2, easing: motion.loop, useNativeDriver: true }),
        ])
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), index * (CYCLE_MS / 2)));
    });

    return () => {
      timers.forEach(clearTimeout);
      loops.forEach(loop => loop.stop());
    };
  }, [active, groups]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {geometry.stars.map((star, index) => (
        <Animated.View
          key={index}
          style={{
            position: 'absolute',
            left: center + star.x - 1,
            top: center + star.y - 1,
            width: 2,
            height: 2,
            borderRadius: 1,
            backgroundColor: '#ffffff',
            opacity: groups[star.group],
          }}
        />
      ))}
    </View>
  );
};

export default React.memo(Stars);
