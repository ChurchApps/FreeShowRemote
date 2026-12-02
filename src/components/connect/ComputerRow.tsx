import { CaretRight, Check, PlugsConnected, Play, Sliders, Television, Users } from 'phosphor-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { deviceKind, DeviceMeta } from '../../utils/deviceKind';
import { getDeviceType } from '../../utils/navigationUtils';
import { tokens } from '../../theme/tokens';
import { DeviceIcon } from '../DeviceIcon';
import PressScale from '../PressScale';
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
  /** Shows a small inline Connecting state in place of the trailing glyphs. */
  connecting?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** The computer the main Connect button will connect to. */
  selected?: boolean;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
  /** Sits inside a card: no fill, no radius, no outline. */
  flat?: boolean;
}

const ComputerRow: React.FC<ComputerRowProps> = ({
  name,
  subtitle,
  meta,
  capabilities,
  connected = false,
  connecting = false,
  disabled = false,
  onPress,
  onLongPress,
  selected = false,
  trailing,
  showChevron = true,
  accessibilityLabel,
  accessibilityHint,
  scale = 1,
  hasTVPreferredFocus = false,
  flat = false,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);
  const hasCapabilities = !!capabilities && capabilities.length > 0;

  const body = (
    <>
      {selected && flat && <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: px(16), bottom: px(16), width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: tokens.color.accent }} />}
      <View style={{ width: px(56), alignItems: 'flex-start', justifyContent: 'center' }}>
        <DeviceIcon kind={deviceKind(name, meta)} size={px(44)} />
      </View>

      <View style={{ flex: 1, marginRight: 8, flexShrink: 1 }}>
        <Text
          style={{ fontSize: px(17), fontWeight: 'bold', color: tokens.color.ink }}
          numberOfLines={1}
        >
          {name}
        </Text>
        {!!subtitle && (
          <Text
            style={{ fontSize: px(13), color: tokens.color.inkDim, marginTop: 2 }}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        )}
      </View>

      {/* One fixed-width status slot so Connecting / check / glyphs swap without reflowing the name. */}
      <View
        style={
          hasCapabilities
            ? { width: px(104), alignItems: 'flex-end', justifyContent: 'center' }
            : { alignItems: 'flex-end', justifyContent: 'center' }
        }
      >
        {connecting && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(6) }}>
            <PlugsConnected size={px(18)} color={tokens.color.accent} weight="bold" />
            <Text style={{ fontSize: px(14), color: tokens.color.inkDim }}>{t('scanCard.connecting')}</Text>
          </View>
        )}

        {connected && !connecting && <Check size={px(22)} color={tokens.color.accent} weight="bold" />}

        {!connected && !connecting && hasCapabilities && (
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
      </View>

      {!connected && !connecting && !hasCapabilities && showChevron && !trailing && (
        <CaretRight size={px(18)} color={tokens.color.inkFaint} weight="bold" />
      )}

      {!!trailing && <View style={{ flexDirection: 'row', alignItems: 'center' }}>{trailing}</View>}
    </>
  );

  const radius = flat ? 0 : Math.round(tokens.radius.card * scale);
  const rowStyle = {
    minHeight: px(72),
    paddingVertical: px(8),
    borderRadius: radius,
    backgroundColor: selected && flat ? 'rgba(240,0,140,0.07)' : flat ? 'transparent' : tokens.color.surface,
    paddingHorizontal: px(flat ? 20 : 16),
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderWidth: connected && !flat ? 2 : 0,
    borderColor: connected ? tokens.color.accent : 'transparent',
    opacity: disabled ? 0.45 : 1,
  };

  if (isTV) {
    return (
      <TVFocusable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled || !onPress}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={radius}
        style={rowStyle}
      >
        {body}
      </TVFocusable>
    );
  }

  return (
    <PressScale
      style={rowStyle}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || !onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel || name}
      accessibilityHint={accessibilityHint}
    >
      {body}
    </PressScale>
  );
};

export default ComputerRow;
