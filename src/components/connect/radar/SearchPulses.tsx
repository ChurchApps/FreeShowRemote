import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { RadarGeometry } from './layout';
import { motion } from '../../../theme/motion';

const PULSE_COUNT = 3;
const PULSE_MS = 3000;

/** Rings that expand from the disc while searching. Transform and opacity only, all on the native driver. */
const SearchPulses: React.FC<{ active: boolean; geometry: RadarGeometry }> = ({ active, geometry }) => {
  const startScale = geometry.disc / geometry.stage;
  const pulses = useRef(Array.from({ length: PULSE_COUNT }, () => new Animated.Value(0))).current;
  const visible = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Pulses fade away when the search ends rather than vanishing mid-ring.
    const fade = Animated.timing(visible, { toValue: active ? 1 : 0, duration: active ? motion.duration.base : motion.duration.enter, easing: motion.ease.out, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [active, visible]);

  useEffect(() => {
    if (!active) return;

    const loops: Animated.CompositeAnimation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    pulses.forEach((pulse, index) => {
      pulse.setValue(0);
      const loop = Animated.loop(
        Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, easing: motion.ease.out, useNativeDriver: true })
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), (index * PULSE_MS) / PULSE_COUNT));
    });

    return () => {
      timers.forEach(clearTimeout);
      loops.forEach(loop => loop.stop());
    };
  }, [active, pulses]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: visible }]} pointerEvents="none">
      {pulses.map((pulse, index) => (
        <Animated.View
          key={index}
          style={[
            styles.pulse,
            { width: geometry.stage, height: geometry.stage, borderRadius: geometry.stage / 2 },
            {
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [startScale, 1] }) }],
            },
          ]}
        />
      ))}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  pulse: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
  },
});

export default React.memo(SearchPulses);
