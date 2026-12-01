import { LinearGradient } from 'expo-linear-gradient';
import WifiGlyph from '../WifiGlyph';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { tokens } from '../../theme/tokens';
import { getDeviceType } from '../../utils/navigationUtils';
import TVFocusable from '../TVFocusable';

export type ScanCardState = 'idle' | 'scanning' | 'done' | 'empty';

interface ScanCardProps {
  state: ScanCardState;
  count?: number;
  onPress: () => void;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}

const ScanCard: React.FC<ScanCardProps> = ({
  state,
  count = 0,
  onPress,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);
  const rings = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  const isScanning = state === 'scanning';

  useEffect(() => {
    if (!isScanning) {
      rings.forEach(ring => ring.setValue(0));
      return;
    }

    const loops: Animated.CompositeAnimation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    rings.forEach((ring, index) => {
      ring.setValue(0);
      const loop = Animated.loop(
        Animated.timing(ring, {
          toValue: 1,
          duration: 2400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        })
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), index * 800));
    });

    return () => {
      timers.forEach(timer => clearTimeout(timer));
      loops.forEach(loop => loop.stop());
      rings.forEach(ring => ring.setValue(0));
    };
  }, [isScanning, rings]);

  const title = (() => {
    if (state === 'scanning') return t('scanCard.searchingTitle');
    if (state === 'empty') return t('scanCard.noComputersTitle');
    if (state === 'done') {
      return count === 1
        ? t('scanCard.foundOne', { count })
        : t('scanCard.foundMany', { count });
    }
    return t('scanCard.idleTitle');
  })();

  const subtitle = (() => {
    if (state === 'scanning') return t('scanCard.searchingSubtitle');
    if (state === 'empty') return t('scanCard.noComputersSubtitle');
    if (state === 'done') return t('scanCard.foundSubtitle');
    return t('scanCard.idleSubtitle');
  })();

  const buttonLabel = (() => {
    if (state === 'scanning') return t('scanCard.stopSearching');
    if (state === 'empty') return t('scanCard.searchAgain');
    if (state === 'done') return t('scanCard.searchAgain');
    return t('scanCard.search');
  })();

  const buttonStyle = {
    height: px(46),
    borderRadius: px(16),
    backgroundColor:
      state === 'empty'
        ? tokens.color.accent
        : isScanning
          ? 'rgba(255,255,255,0.06)'
          : tokens.color.surface2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  const buttonTextStyle = {
    fontSize: px(15),
    fontWeight: '600' as const,
    color: state === 'empty' ? '#ffffff' : isScanning ? tokens.color.inkDim : tokens.color.ink,
  };

  const button =
    isTV ? (
      <TVFocusable
        onPress={onPress}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={px(16)}
        style={buttonStyle}
      >
        <Text style={buttonTextStyle}>{buttonLabel}</Text>
      </TVFocusable>
    ) : (
      <TouchableOpacity
        style={buttonStyle}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
        accessibilityHint={
          isScanning
            ? 'Stop scanning for FreeShow computers on this network'
            : 'Search this Wi-Fi network for FreeShow computers'
        }
      >
        <Text style={buttonTextStyle}>{buttonLabel}</Text>
      </TouchableOpacity>
    );

  return (
    <View
      style={{
        height: px(154),
        borderRadius: Math.round(tokens.radius.panel * scale),
        backgroundColor: tokens.color.surface,
        paddingHorizontal: px(20),
        paddingVertical: px(18),
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}
    >
      {isScanning && (
        <LinearGradient
          colors={['rgba(240,0,140,0.14)', 'rgba(240,0,140,0)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          pointerEvents="none"
          style={styles.leftTint}
        />
      )}

      <View style={{ height: px(52), flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: px(48), height: px(48), alignItems: 'center', justifyContent: 'center' }}>
          {isScanning &&
            rings.map((ring, index) => (
              <Animated.View
                key={index}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: px(48),
                  height: px(48),
                  borderRadius: px(24),
                  borderWidth: 1,
                  borderColor: tokens.color.accent,
                  opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
                  transform: [
                    { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) },
                  ],
                }}
              />
            ))}
          <View
            style={{
              width: px(48),
              height: px(48),
              borderRadius: px(24),
              backgroundColor: tokens.color.surface2,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <WifiGlyph size={px(24)} color={tokens.color.accent} />
          </View>
        </View>

        <View style={{ flex: 1, marginLeft: px(14) }}>
          <Text style={{ fontSize: px(18), fontWeight: 'bold', color: tokens.color.ink }} numberOfLines={1} ellipsizeMode="tail">
            {title}
          </Text>
          <Text style={{ fontSize: px(14), color: tokens.color.inkDim, marginTop: 3 }} numberOfLines={1} ellipsizeMode="tail">
            {subtitle}
          </Text>
        </View>
      </View>

      {button}
    </View>
  );
};

const styles = StyleSheet.create({
  leftTint: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '55%',
  },
});

export default ScanCard;
