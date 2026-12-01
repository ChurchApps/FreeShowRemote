import { CaretRight, Check, Play, Sliders, Television, Users } from 'phosphor-react-native';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { deviceKind, DeviceMeta } from '../../utils/deviceKind';
import { getDeviceType } from '../../utils/navigationUtils';
import { tokens } from '../../theme/tokens';
import { DeviceIcon } from '../DeviceIcon';
import TVFocusable from '../TVFocusable';

const CAPABILITY_GLYPHS = [
  { key: 'remoteshow', Icon: Play, color: tokens.color.gel.remote },
  { key: 'stageshow', Icon: Users, color: tokens.color.gel.stage },
  { key: 'controlshow', Icon: Sliders, color: tokens.color.gel.control },
  { key: 'outputshow', Icon: Television, color: tokens.color.gel.output },
];

export interface ComputerRowProps {
  name: string;
  subtitle?: string;
  meta?: DeviceMeta;
  capabilities?: string[] | null;
  connected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}

const ComputerRow: React.FC<ComputerRowProps> = ({
  name,
  subtitle,
  meta,
  capabilities,
  connected = false,
  disabled = false,
  onPress,
  trailing,
  showChevron = true,
  accessibilityLabel,
  accessibilityHint,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);
  const hasCapabilities = !!capabilities && capabilities.length > 0;

  const body = (
    <>
      <View style={{ width: px(56), alignItems: 'flex-start', justifyContent: 'center' }}>
        <DeviceIcon kind={deviceKind(name, meta)} size={px(44)} />
      </View>

      <View style={{ flex: 1, marginRight: 8 }}>
        <Text
          style={{ fontSize: px(17), fontWeight: 'bold', color: tokens.color.ink }}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {name}
        </Text>
        {!!subtitle && (
          <Text
            style={{ fontSize: px(13), color: tokens.color.inkDim, marginTop: 2 }}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {subtitle}
          </Text>
        )}
      </View>

      {connected && <Check size={px(22)} color={tokens.color.accent} weight="bold" />}

      {!connected && hasCapabilities && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(7) }}>
          {CAPABILITY_GLYPHS.map(({ key, Icon, color }) => {
            const available = (capabilities as string[]).includes(key);
            return (
              <Icon
                key={key}
                size={px(17)}
                color={color}
                weight="regular"
                style={available ? undefined : { opacity: 0.22 }}
              />
            );
          })}
        </View>
      )}

      {!connected && !hasCapabilities && showChevron && !trailing && (
        <CaretRight size={px(18)} color={tokens.color.inkFaint} weight="bold" />
      )}

      {!!trailing && <View style={{ flexDirection: 'row', alignItems: 'center' }}>{trailing}</View>}
    </>
  );

  const rowStyle = {
    height: px(72),
    borderRadius: Math.round(tokens.radius.card * scale),
    backgroundColor: tokens.color.surface,
    paddingHorizontal: px(16),
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderWidth: connected ? 2 : 0,
    borderColor: connected ? tokens.color.accent : 'transparent',
    opacity: disabled ? 0.45 : 1,
  };

  if (isTV) {
    return (
      <TVFocusable
        onPress={onPress}
        disabled={disabled || !onPress}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={Math.round(tokens.radius.card * scale)}
        style={rowStyle}
      >
        {body}
      </TVFocusable>
    );
  }

  return (
    <TouchableOpacity
      style={rowStyle}
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || name}
      accessibilityHint={accessibilityHint}
    >
      {body}
    </TouchableOpacity>
  );
};

export const ComputerRowSkeleton: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <View
    style={{
      height: Math.round(72 * scale),
      borderRadius: Math.round(tokens.radius.card * scale),
      backgroundColor: tokens.color.surface2,
    }}
  />
);

export default ComputerRow;
