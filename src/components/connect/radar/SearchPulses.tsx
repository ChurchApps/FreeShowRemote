import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { RadarGeometry } from './layout';

const PULSE_COUNT = 3;
const PULSE_MS = 3000;

/** Rings that expand from the disc while searching. Transform and opacity only, all on the native driver. */
const SearchPulses: React.FC<{ active: boolean; geometry: RadarGeometry }> = ({ active, geometry }) => {
  const startScale = geometry.disc / geometry.stage;
  const pulses = useRef(Array.from({ length: PULSE_COUNT }, () => new Animated.Value(0))).current;

  useEffect(() => {
    if (!active) {
      pulses.forEach(pulse => pulse.setValue(0));
      return;
    }

    const loops: Animated.CompositeAnimation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    pulses.forEach((pulse, index) => {
      pulse.setValue(0);
      const loop = Animated.loop(
        Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true })
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), (index * PULSE_MS) / PULSE_COUNT));
    });

    return () => {
      timers.forEach(clearTimeout);
      loops.forEach(loop => loop.stop());
      pulses.forEach(pulse => pulse.setValue(0));
    };
  }, [active, pulses]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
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
    </View>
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
