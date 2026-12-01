import React from 'react';
import { Text, View } from 'react-native';
import { tokens } from '../../theme/tokens';
import { getDeviceType } from '../../utils/navigationUtils';
import PressScale from '../PressScale';
import TVFocusable from '../TVFocusable';

interface ActionTileProps {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  active?: boolean;
  accessibilityHint?: string;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}

const ActionTile: React.FC<ActionTileProps> = ({
  label,
  icon,
  onPress,
  active = false,
  accessibilityHint,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);

  const body = (
    <>
      <View style={{ height: px(24), alignItems: 'flex-start', justifyContent: 'center' }}>{icon}</View>
      <Text
        style={{ fontSize: px(16), fontWeight: 'bold', color: tokens.color.ink }}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
    </>
  );

  const tileStyle = {
    minHeight: px(92),
    flex: 1,
    borderRadius: Math.round(tokens.radius.card * scale),
    backgroundColor: tokens.color.surface,
    padding: px(16),
    justifyContent: 'space-between' as const,
    gap: px(8),
    borderWidth: 1,
    borderColor: active ? tokens.color.accent : 'transparent',
  };

  if (isTV) {
    return (
      <TVFocusable
        onPress={onPress}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={Math.round(tokens.radius.card * scale)}
        containerStyle={{ flex: 1 }}
        style={tileStyle}
      >
        {body}
      </TVFocusable>
    );
  }

  return (
    <PressScale
      style={tileStyle}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
    >
      {body}
    </PressScale>
  );
};

export default ActionTile;
