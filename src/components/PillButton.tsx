import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';

import { tokens } from '../theme/tokens';
import { getDeviceType } from '../utils/navigationUtils';
import PressScale from './PressScale';
import TVFocusable from './TVFocusable';
import { motion } from '../theme/motion';

export type PillKind = 'primary' | 'danger' | 'quiet';

const KINDS: PillKind[] = ['primary', 'danger', 'quiet'];
const FILLS = [tokens.color.accent, tokens.color.danger, tokens.color.surface2];

/** The one pill button: accent for the main action, danger for destructive, quiet for the rest. */
const PillButton: React.FC<{
  label: string;
  onPress: () => void;
  kind?: PillKind;
  disabled?: boolean;
  /** Share the row equally with sibling buttons. */
  row?: boolean;
  hasTVPreferredFocus?: boolean;
}> = ({ label, onPress, kind = 'quiet', disabled = false, row = false, hasTVPreferredFocus = false }) => {
  const kindIndex = KINDS.indexOf(kind);
  const fill = useRef(new Animated.Value(kindIndex)).current;

  // The fill eases between kinds, so a state change never flashes a different colour.
  useEffect(() => {
    const animation = Animated.timing(fill, { toValue: kindIndex, duration: motion.duration.base, easing: motion.ease.out, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [kindIndex, fill]);

  const background = FILLS[kindIndex];
  const style = [styles.button, { backgroundColor: background }, disabled && { opacity: 0.5 }];
  const grow = row ? { flex: 1 } : undefined;
  const text = (
    <Text
      style={[styles.text, kind === 'quiet' && { color: tokens.color.ink }]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}
    >
      {label}
    </Text>
  );

  if (getDeviceType().isTV) {
    return (
      <TVFocusable
        onPress={onPress}
        disabled={disabled}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={tokens.radius.pill}
        ringColor={kind === 'quiet' ? tokens.color.accent : tokens.color.ink}
        containerStyle={grow}
        style={StyleSheet.flatten(style)}
      >
        {text}
      </TVFocusable>
    );
  }

  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.button, disabled && { opacity: 0.5 }, grow]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: tokens.radius.pill, backgroundColor: fill.interpolate({ inputRange: [0, 1, 2], outputRange: FILLS }) },
        ]}
      />
      {text}
    </PressScale>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  text: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
});

export default PillButton;
