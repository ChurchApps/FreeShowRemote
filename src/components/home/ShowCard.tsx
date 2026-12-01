import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { motion, useReducedMotion } from '../../theme/motion';
import { tokens } from '../../theme/tokens';
import { ShowOption } from '../../types';
import { getDeviceType } from '../../utils/navigationUtils';
import FadeIn from '../FadeIn';
import PressScale from '../PressScale';
import TVFocusable from '../TVFocusable';
import ShowCardArt from './ShowCardArt';

interface ShowCardProps {
  show: ShowOption;
  width: number;
  /** Card height; defaults to 228 at scale 1. */
  height?: number;
  /** Full-width, skinny layout: art on the left, name centred. */
  wide?: boolean;
  /** Greyed out: not connected, or this interface is disabled. */
  inactive?: boolean;
  onPress: () => void;
  onLongPress: () => void;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
  /** Entrance stagger position. */
  index?: number;
}

const GEL: Record<string, string> = tokens.color.gel;

const parseHex = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** Flat blend of an interface colour at 13% over the app ground. */
const cardBackground = (id: string): string => {
  const base = GEL[id] ?? tokens.color.accent;
  const [r, g, b] = parseHex(base);
  const [groundR, groundG, groundB] = parseHex(tokens.color.ground);
  const mix = (channel: number, ground: number) =>
    Math.round(channel * 0.13 + ground * 0.87)
      .toString(16)
      .padStart(2, '0');

  return `#${mix(r, groundR)}${mix(g, groundG)}${mix(b, groundB)}`;
};

const ShowCard: React.FC<ShowCardProps> = ({
  show,
  width,
  height,
  wide = false,
  inactive = false,
  onPress,
  onLongPress,
  scale = 1,
  hasTVPreferredFocus = false,
  index = 0,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const px = (value: number) => Math.round(value * scale);

  const reduced = useReducedMotion();
  const active = useRef(new Animated.Value(inactive ? 0 : 1)).current;
  useEffect(() => {
    if (reduced) {
      active.setValue(inactive ? 0 : 1);
      return;
    }
    Animated.timing(active, {
      toValue: inactive ? 0 : 1,
      duration: motion.duration.base,
      easing: motion.easing.inOut,
      useNativeDriver: true,
    }).start();
  }, [inactive, reduced, active]);

  const cardHeight = height ?? px(228);
  const labelSpace = px(34 + 28);
  const artWidth = wide
    ? Math.round((cardHeight - px(14)) * 1.2)
    : Math.round(Math.min((width - px(24)) * 0.88, (cardHeight - labelSpace) * 1.2));
  const radius = Math.round(tokens.radius.card * scale);

  const body = (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, backgroundColor: cardBackground(show.id), opacity: active },
        ]}
      />
      <Animated.View
        style={{
          flex: wide ? 0 : 1,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: active.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
        }}
        pointerEvents="none"
      >
        <ShowCardArt id={show.id} width={artWidth} />
      </Animated.View>
      <Animated.Text
        style={{
          fontSize: px(18),
          fontWeight: '700',
          color: tokens.color.ink,
          textAlign: 'center',
          ...(wide && { flex: 1, paddingRight: artWidth }),
          opacity: active.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
        }}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {t(`interfaces.${show.id}.title`, { defaultValue: show.title })}
      </Animated.Text>
    </>
  );

  const shellStyle = {
    width,
    height: cardHeight,
    borderRadius: radius,
    backgroundColor: tokens.color.surface,
    ...(wide
      ? { flexDirection: 'row' as const, alignItems: 'center' as const, paddingHorizontal: px(10) }
      : { paddingHorizontal: px(12), paddingTop: px(16), paddingBottom: px(18) }),
  };

  if (isTV) {
    return (
      <FadeIn index={index}>
      <TVFocusable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={300}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={radius}
        style={shellStyle}
      >
        {body}
      </TVFocusable>
      </FadeIn>
    );
  }

  return (
    <FadeIn index={index}>
      <PressScale
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={300}
        accessibilityRole="button"
        accessibilityLabel={t(`interfaces.${show.id}.title`, { defaultValue: show.title })}
        style={shellStyle}
      >
        {body}
      </PressScale>
    </FadeIn>
  );
};

export default ShowCard;
