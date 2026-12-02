import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { tokens } from '../../../theme/tokens';
import { DeviceKind } from '../../../utils/deviceKind';
import DeviceIcon from '../../DeviceIcon';
import { RadarGeometry } from './layout';
import { motion } from '../../../theme/motion';

interface RadarNodeProps {
  kind: DeviceKind;
  x: number;
  y: number;
  /** False for computers that were already known when the screen opened: they appear without the entrance. */
  animate: boolean;
  selected?: boolean;
  geometry: RadarGeometry;
}

/** A discovered computer: a small glass node that blooms in with one pink ping, then stays put. */
const RadarNode: React.FC<RadarNodeProps> = ({ kind, x, y, animate, selected = false, geometry }) => {
  const { node, stage } = geometry;
  const bloom = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const ping = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) return;
    const entrance = Animated.parallel([
      Animated.spring(bloom, { toValue: 1, ...motion.spring, useNativeDriver: true }),
      Animated.timing(ping, { toValue: 1, duration: motion.duration.ambient, easing: motion.ease.out, useNativeDriver: true }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [animate, bloom, ping]);

  const left = stage / 2 + x - node / 2;
  const top = stage / 2 + y - node / 2;

  return (
    <View style={[styles.slot, { left, top, width: node, height: node }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.ping,
          { borderRadius: node / 2 },
          {
            opacity: ping.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0] }),
            transform: [{ scale: ping.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.node,
          { borderRadius: node / 2 },
          selected && styles.selected,
          {
            opacity: bloom.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ scale: bloom }],
          },
        ]}
      >
        <DeviceIcon kind={kind} size={Math.round(20 * geometry.scale)} color="#ffffff" />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  slot: { position: 'absolute' },
  node: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  selected: { borderColor: tokens.color.accent, backgroundColor: 'rgba(240,0,140,0.16)' },
  ping: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    borderWidth: 1.5,
    borderColor: tokens.color.accent,
  },
});

export default React.memo(RadarNode);
