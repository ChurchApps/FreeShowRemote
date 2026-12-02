import React from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens } from '../../theme/tokens';
import { getDeviceType } from '../../utils/navigationUtils';
import PressScale from '../PressScale';
import TVFocusable from '../TVFocusable';

export interface QuickAction {
  key: string;
  /** Spoken label; the button itself shows only the icon. */
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  active?: boolean;
  hint?: string;
}

/** A centred row of icon-only round buttons. Secondary actions stay quiet so the one primary button leads. */
const QuickActions: React.FC<{ items: QuickAction[]; scale?: number }> = ({ items, scale = 1 }) => {
  const size = Math.round(56 * scale);
  const isTV = getDeviceType().isTV;

  const circle = (item: QuickAction) => ({
    width: size,
    height: size,
    borderRadius: size / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: item.active ? tokens.color.accent : 'rgba(255,255,255,0.12)',
    backgroundColor: item.active ? 'rgba(240,0,140,0.12)' : 'rgba(255,255,255,0.04)',
  });

  return (
    <View style={[styles.row, { gap: Math.round(16 * scale) }]}>
      {items.map(item =>
        isTV ? (
          <TVFocusable key={item.key} onPress={item.onPress} focusRadius={size / 2} style={circle(item)}>
            {item.icon}
          </TVFocusable>
        ) : (
          <PressScale
            key={item.key}
            style={circle(item)}
            onPress={item.onPress}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityHint={item.hint}
            accessibilityState={{ selected: !!item.active }}
          >
            {item.icon}
          </PressScale>
        )
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
});

export default QuickActions;
