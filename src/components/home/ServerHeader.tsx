import { ArrowClockwise, CaretRight, Plugs, WarningCircle } from 'phosphor-react-native';
import { useTabVisible } from '../../utils/tabVisibility';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Text, View } from 'react-native';

import { tokens } from '../../theme/tokens';
import { deviceKind } from '../../utils/deviceKind';
import { getDeviceType } from '../../utils/navigationUtils';
import DeviceIcon from '../DeviceIcon';
import PressScale from '../PressScale';
import TVFocusable from '../TVFocusable';
import { motion } from '../../theme/motion';

interface ServerHeaderProps {
  isConnected: boolean;
  isConnecting: boolean;
  /** Last connection attempt failed or the connection was lost. */
  hasError?: boolean;
  connectionName: string | null;
  connectionHost: string | null;
  onPressConnect: () => void;
  onCancelConnect: () => void;
  onRetry?: () => void;
  onEditName?: () => void;
  onDisconnect: () => void;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  /** Card height in px (already scaled); defaults to SERVER_HEADER_HEIGHT * scale. */
  height?: number;
  hasTVPreferredFocus?: boolean;
}

/** Soft opacity pulse, only while `active`. */
/** Shared by Home and Connect so the card is the same size on both. */
export const SERVER_HEADER_HEIGHT = 84;

const usePulse = (active: boolean) => {
  const value = useRef(new Animated.Value(1)).current;
  const tabVisible = useTabVisible();
  useEffect(() => {
    if (!active || !tabVisible) {
      value.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 0.5, duration: motion.duration.ambient, easing: motion.loop, useNativeDriver: true }),
        Animated.timing(value, { toValue: 1, duration: motion.duration.ambient, easing: motion.loop, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, tabVisible, value]);
  return value;
};

/** Flat card describing the connected computer (or the current connection state). */
const ServerHeader: React.FC<ServerHeaderProps> = ({
  isConnected,
  isConnecting,
  hasError = false,
  connectionName,
  connectionHost,
  onPressConnect,
  onCancelConnect,
  onRetry,
  onEditName,
  onDisconnect,
  scale = 1,
  height,
  hasTVPreferredFocus = false,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);

  const rawName = connectionName?.trim() ?? '';
  const hasName = !!rawName && rawName !== connectionHost;
  const name = hasName ? rawName : t('home.connected');
  const kind = deviceKind(hasName ? rawName : connectionHost);
  const showError = hasError && !isConnected && !isConnecting;

  const pulse = usePulse(isConnecting);

  const rowStyle = {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: px(18),
    gap: px(14),
  };
  // Same size in every state; long text wraps instead of shrinking.
  const subtitleStyle = { fontSize: px(14), lineHeight: px(18), color: tokens.color.inkDim };
  const tile = (children: React.ReactNode) => (
    <View
      style={{
        width: px(56),
        height: px(56),
        borderRadius: px(28),
        backgroundColor: tokens.color.surface2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </View>
  );

  const connectedBody = (
    <View style={rowStyle}>
      {tile(<DeviceIcon kind={kind} size={px(32)} />)}

      <View style={{ flex: 1, justifyContent: 'center', gap: 2 }}>
        <Text
          style={{ fontSize: px(22), fontWeight: '700', letterSpacing: -0.5 * scale, color: tokens.color.ink }}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {name}
        </Text>
        {!!connectionHost && (
          <Text
            style={subtitleStyle}
            numberOfLines={2}
          >
            {connectionHost}
          </Text>
        )}
      </View>

    </View>
  );

  const stateTitle = showError
    ? t('home.connectionLost', { defaultValue: 'Connection lost' })
    : isConnecting
      ? hasName
        ? t('home.connectingTo', { name: rawName })
        : t('home.connecting')
      : t('home.notConnected');

  const stateSubtitle = showError
    ? t('common.tryAgain', { defaultValue: 'Try again' })
    : isConnecting
      ? connectionHost ?? t('interfaceScreen.establishingConnection')
      : t('interfaceScreen.notConnectedSubtitle');

  const stateBody = (
    <View style={rowStyle}>
      {tile(
        showError ? (
          <WarningCircle size={px(28)} color={tokens.color.danger} weight="bold" />
        ) : (
          <Animated.View style={{ opacity: pulse }}>
            <Plugs size={px(26)} color={tokens.color.inkDim} weight="bold" />
          </Animated.View>
        )
      )}
      <View style={{ flex: 1, justifyContent: 'center', gap: 2 }}>
        <Text
          style={{ fontSize: px(22), fontWeight: '700', letterSpacing: -0.5 * scale, color: tokens.color.ink }}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {stateTitle}
        </Text>
        <Text style={subtitleStyle} numberOfLines={2}>
          {stateSubtitle}
        </Text>
      </View>
      {showError && onRetry ? (
        <ArrowClockwise size={px(22)} color={tokens.color.inkDim} weight="bold" />
      ) : (
        <CaretRight size={px(22)} color={tokens.color.inkFaint} weight="bold" />
      )}
    </View>
  );

  const radius = Math.round(tokens.radius.panel * scale);
  const shellStyle = {
    height: height ?? px(SERVER_HEADER_HEIGHT),
    borderRadius: radius,
    borderWidth: 1,
    borderColor: tokens.color.line,
    backgroundColor: isConnected ? '#1b1928' : tokens.color.surface,
    ...(isConnected && { borderColor: '#2f2c42' }),
    overflow: 'hidden' as const,
  };

  const body = isConnected ? connectedBody : stateBody;

  if (isTV) {
    return (
      <TVFocusable
        onPress={isConnected ? onDisconnect : isConnecting ? onCancelConnect : showError && onRetry ? onRetry : onPressConnect}
        onLongPress={isConnected ? onEditName : undefined}
        delayLongPress={450}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={radius}
        style={shellStyle}
      >
        {body}
      </TVFocusable>
    );
  }

  return (
    <PressScale
      onPress={isConnected ? onDisconnect : isConnecting ? onCancelConnect : showError && onRetry ? onRetry : onPressConnect}
      onLongPress={isConnected ? onEditName : undefined}
      delayLongPress={450}
      style={shellStyle}
      accessibilityRole="button"
      accessibilityLabel={isConnected ? name : stateTitle}
      accessibilityHint={isConnected ? t('common.disconnect') : undefined}
    >
      {body}
    </PressScale>
  );
};

export default ServerHeader;
