import React from 'react';
import { Text, View } from 'react-native';
import { tokens } from '../../theme/tokens';
import { getDeviceType } from '../../utils/navigationUtils';
import PressScale from '../PressScale';
import TVFocusable from '../TVFocusable';

export interface ActionBarItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  active?: boolean;
  hint?: string;
}

const HAIRLINE = 'rgba(255,255,255,0.1)';

/** One hairline pill split into inline actions. On TV each half is its own focus target. */
const ActionBar: React.FC<{ items: ActionBarItem[]; scale?: number }> = ({ items, scale = 1 }) => {
  const px = (value: number) => Math.round(value * scale);
  const isTV = getDeviceType().isTV;

  const content = (item: ActionBarItem) => (
    <>
      {item.icon}
      <Text style={{ fontSize: px(15), fontWeight: '600', color: tokens.color.ink }} numberOfLines={1}>
        {item.label}
      </Text>
    </>
  );

  const halfStyle = (item: ActionBarItem) => ({
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: px(10),
    paddingVertical: px(18),
    backgroundColor: item.active ? 'rgba(240,0,140,0.12)' : 'transparent',
  });

  if (isTV) {
    return (
      <View style={{ flexDirection: 'row', gap: px(12) }}>
        {items.map(item => (
          <TVFocusable
            key={item.key}
            onPress={item.onPress}
            focusRadius={tokens.radius.pill}
            containerStyle={{ flex: 1 }}
            style={{
              ...halfStyle(item),
              borderRadius: tokens.radius.pill,
              borderWidth: 1,
              borderColor: HAIRLINE,
            }}
          >
            {content(item)}
          </TVFocusable>
        ))}
      </View>
    );
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        borderRadius: tokens.radius.pill,
        borderWidth: 1,
        borderColor: HAIRLINE,
        backgroundColor: 'rgba(255,255,255,0.035)',
        overflow: 'hidden',
      }}
    >
      {items.map((item, index) => (
        <React.Fragment key={item.key}>
          {index > 0 && <View style={{ width: 1, marginVertical: px(14), backgroundColor: HAIRLINE }} />}
          <PressScale
            style={halfStyle(item)}
            onPress={item.onPress}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityHint={item.hint}
          >
            {content(item)}
          </PressScale>
        </React.Fragment>
      ))}
    </View>
  );
};

export default ActionBar;
