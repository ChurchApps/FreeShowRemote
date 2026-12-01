import { CaretRight, PencilSimple, Plugs, WarningCircle } from 'phosphor-react-native';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { motion, useReducedMotion } from '../../theme/motion';
import { tokens } from '../../theme/tokens';
import { deviceKind } from '../../utils/deviceKind';
import { getDeviceType } from '../../utils/navigationUtils';
import DeviceIcon from '../DeviceIcon';
import PillButton from '../PillButton';
import PressScale from '../PressScale';
import TVFocusable from '../TVFocusable';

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
  /** Card height in px (already scaled); defaults to 100 * scale. */
  height?: number;
  hasTVPreferredFocus?: boolean;
}

/** Fades its children in whenever it is (re)mounted; used with a `key` to cross-fade state changes. */
const FadeSwap: React.FC<{ children: React.ReactNode; style?: object }> = ({ children, style }) => {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    Animated.timing(value, {
      toValue: 1,
      duration: motion.duration.base,
      easing: motion.easing.out,
      useNativeDriver: true,
    }).start();
  }, [reduced, value]);
  return <Animated.View style={[style, { opacity: value }]}>{children}</Animated.View>;
};

/** Soft opacity pulse, only while `active`. */
const usePulse = (active: boolean) => {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active || reduced) {
      value.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 0.5, duration: 900, easing: motion.easing.inOut, useNativeDriver: true }),
        Animated.timing(value, { toValue: 1, duration: 900, easing: motion.easing.inOut, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduced, value]);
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
  const reduced = useReducedMotion();
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);

  const rawName = connectionName?.trim() ?? '';
  const hasName = !!rawName && rawName !== connectionHost;
  const name = hasName ? rawName : t('home.unnamedComputer');
  const kind = deviceKind(hasName ? rawName : connectionHost);
  const showError = hasError && !isConnected && !isConnecting;
  const mode = isConnected ? 'connected' : isConnecting ? 'connecting' : showError ? 'error' : 'idle';

  // Blend between the idle and connected surfaces with an opacity layer (native driver).
  const active = useRef(new Animated.Value(isConnected ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      active.setValue(isConnected ? 1 : 0);
      return;
    }
    Animated.timing(active, {
      toValue: isConnected ? 1 : 0,
      duration: motion.duration.base,
      easing: motion.easing.inOut,
      useNativeDriver: true,
    }).start();
  }, [isConnected, reduced, active]);

  const pulse = usePulse(isConnecting);

  const rowStyle = {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: px(18),
    gap: px(14),
  };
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
    <FadeSwap key="connected" style={rowStyle}>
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
            style={{ fontSize: px(14), color: tokens.color.inkDim }}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {connectionHost}
          </Text>
        )}
      </View>

      {!isTV && !!onEditName && (
        <PressScale
          onPress={onEditName}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('home.renameComputer', { defaultValue: 'Rename computer' })}
          style={{
            width: px(44),
            height: px(44),
            borderRadius: px(22),
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <PencilSimple size={px(20)} color={tokens.color.inkDim} weight="bold" />
        </PressScale>
      )}
    </FadeSwap>
  );

  const stateTitle = showError
    ? t('home.connectionLost', { defaultValue: 'Connection lost' })
    : isConnecting
      ? hasName
        ? t('home.connectingTo', { name: rawName })
        : t('home.connecting')
      : t('home.notConnected');

  const stateSubtitle = showError
    ? connectionHost ?? t('interfaceScreen.notConnectedSubtitle')
    : isConnecting
      ? connectionHost ?? t('interfaceScreen.establishingConnection')
      : t('interfaceScreen.notConnectedSubtitle');

  const retryLabel = t('common.tryAgain', { defaultValue: 'Try again' });

  const stateBody = (
    <FadeSwap key={mode} style={rowStyle}>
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
        <Text
          style={{ fontSize: px(14), color: tokens.color.inkDim }}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {stateSubtitle}
        </Text>
      </View>
      {showError && onRetry ? (
        isTV ? (
          <Text style={{ fontSize: px(16), fontWeight: '700', color: tokens.color.ink }}>{retryLabel}</Text>
        ) : (
          <PillButton label={retryLabel} onPress={onRetry} />
        )
      ) : (
        <CaretRight size={px(22)} color={tokens.color.inkFaint} weight="bold" />
      )}
    </FadeSwap>
  );

  const radius = Math.round(tokens.radius.panel * scale);
  const shellStyle = {
    height: height ?? px(100),
    borderRadius: radius,
    borderWidth: 1,
    borderColor: tokens.color.line,
    backgroundColor: tokens.color.surface,
    overflow: 'hidden' as const,
  };

  const connectedLayer = (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity: active, backgroundColor: '#1b1928', borderColor: '#2f2c42', borderWidth: 1, borderRadius: radius }]}
    />
  );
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
        {connectedLayer}
        {body}
      </TVFocusable>
    );
  }

  return (
    <PressScale
      onPress={isConnected ? onDisconnect : isConnecting ? onCancelConnect : onPressConnect}
      onLongPress={isConnected ? onEditName : undefined}
      delayLongPress={450}
      style={shellStyle}
      accessibilityRole="button"
      accessibilityLabel={isConnected ? name : stateTitle}
      accessibilityHint={isConnected ? t('common.disconnect') : undefined}
    >
      {connectedLayer}
      {body}
    </PressScale>
  );
};

export default ServerHeader;
