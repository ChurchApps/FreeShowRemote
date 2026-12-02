import { useTabVisible } from '../../utils/tabVisibility';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { tokens } from '../../theme/tokens';
import { motion } from '../../theme/motion';

interface ListPlaceholderProps {
  /** Shown until the first computer arrives; then it fades out under the real row. */
  visible: boolean;
  scanning: boolean;
  minHeight: number;
  label: string;
}

/**
 * Skeleton that holds the place of the first row. It pulses while searching and rests quietly otherwise,
 * so the list slot never appears or disappears and the first result simply replaces it.
 */
const ListPlaceholder: React.FC<ListPlaceholderProps> = ({ visible, scanning, minHeight, label }) => {
  const shown = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const tabVisible = useTabVisible();

  useEffect(() => {
    const fade = Animated.timing(shown, { toValue: visible ? 1 : 0, duration: motion.duration.base, easing: motion.ease.out, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [visible, shown]);

  useEffect(() => {
    if (!scanning || !visible || !tabVisible) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: motion.duration.ambient, easing: motion.loop, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: motion.duration.ambient, easing: motion.loop, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanning, visible, tabVisible, pulse]);

  const bar = (width: number | string, height: number) => (
    <View style={{ width: width as number, height, borderRadius: height / 2, backgroundColor: 'rgba(255,255,255,0.09)' }} />
  );

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: shown }]}>
      <Animated.View
        style={[
          styles.row,
          { minHeight, opacity: scanning ? pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) : 0.6 },
        ]}
      >
        <View style={styles.icon} />
        <View style={styles.lines}>
          {scanning ? (
            <>
              {bar('55%', 14)}
              <View style={{ height: 8 }} />
              {bar('35%', 10)}
            </>
          ) : (
            <Text style={styles.label} numberOfLines={2}>
              {label}
            </Text>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 14 },
  icon: { width: 44, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.07)' },
  lines: { flex: 1, justifyContent: 'center' },
  label: { fontSize: 14, lineHeight: 19, color: tokens.color.inkFaint },
});

export default ListPlaceholder;
