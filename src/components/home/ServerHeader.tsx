import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { tokens } from '../../theme/tokens';
import { deviceKind } from '../../utils/deviceKind';
import { getDeviceType } from '../../utils/navigationUtils';
import DeviceIcon from '../DeviceIcon';
import TVFocusable from '../TVFocusable';

interface ServerHeaderProps {
  isConnected: boolean;
  isConnecting: boolean;
  connectionName: string | null;
  connectionHost: string | null;
  onPressConnect: () => void;
  onCancelConnect: () => void;
  onEditName?: () => void;
  onDisconnect: () => void;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}

/** Flat card describing the connected computer (or the current connection state). */
const ServerHeader: React.FC<ServerHeaderProps> = ({
  isConnected,
  isConnecting,
  connectionName,
  connectionHost,
  onPressConnect,
  onCancelConnect,
  onEditName,
  onDisconnect,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);

  const name = connectionName || connectionHost || '';
  const kind = deviceKind(connectionName || connectionHost);
  const showHost = !!connectionHost && connectionHost !== name;

  const connectedBody = (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: px(18), gap: px(14) }}>
      <DeviceIcon kind={kind} size={px(60)} />

      <View style={{ flex: 1, justifyContent: 'center', gap: 2 }}>
        <Text
          style={{ fontSize: px(24), fontWeight: '700', letterSpacing: -0.6 * scale, color: tokens.color.ink }}
          numberOfLines={1}
        >
          {name}
        </Text>
        {showHost && (
          <Text style={{ fontSize: px(14), color: tokens.color.inkDim }} numberOfLines={1}>
            {connectionHost}
          </Text>
        )}
      </View>
    </View>
  );

  const stateTitle = isConnecting
    ? name
      ? t('home.connectingTo', { name })
      : t('home.connecting')
    : t('home.notConnected');

  const stateSubtitle = isConnecting
    ? connectionHost ?? t('interfaceScreen.establishingConnection')
    : t('interfaceScreen.notConnectedSubtitle');

  const stateBody = (
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: px(22), gap: 4 }}>
      <Text style={{ fontSize: px(24), fontWeight: '700', letterSpacing: -0.6 * scale, color: tokens.color.ink }} numberOfLines={1}>
        {stateTitle}
      </Text>
      <Text style={{ fontSize: px(14), color: tokens.color.inkDim, lineHeight: px(18) }} numberOfLines={2}>
        {stateSubtitle}
      </Text>
    </View>
  );

  const shellStyle = {
    height: px(100),
    borderRadius: Math.round(tokens.radius.panel * scale),
    borderWidth: 1,
    borderColor: '#2f2c42',
    backgroundColor: '#1b1928',
    overflow: 'hidden' as const,
  };

  if (isTV) {
    return (
      <TVFocusable
        onPress={isConnected ? onDisconnect : isConnecting ? onCancelConnect : onPressConnect}
        onLongPress={isConnected ? onEditName : undefined}
        delayLongPress={450}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={Math.round(tokens.radius.panel * scale)}
        style={shellStyle}
      >
        {isConnected ? connectedBody : stateBody}
      </TVFocusable>
    );
  }

  return (
    <View style={shellStyle}>
      {isConnected ? (
        <Pressable
          onPress={onDisconnect}
          onLongPress={onEditName}
          delayLongPress={450}
          style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={name}
          accessibilityHint={t('common.disconnect')}
        >
          {connectedBody}
        </Pressable>
      ) : (
        <Pressable
          onPress={isConnecting ? onCancelConnect : onPressConnect}
          style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel={stateTitle}
        >
          {stateBody}
        </Pressable>
      )}
    </View>
  );
};

export default ServerHeader;
