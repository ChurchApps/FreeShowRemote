import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { tokens } from '../../theme/tokens';
import { ShowOption } from '../../types';
import { getDeviceType } from '../../utils/navigationUtils';
import PressScale from '../PressScale';
import Reveal from '../Reveal';
import TVFocusable from '../TVFocusable';
import ShowCardArt from './ShowCardArt';
import { motion } from '../../theme/motion';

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
  /** Position in the first-launch reveal. */
  index?: number;
}

const GEL: Record<string, string> = tokens.color.gel;

const parseHex = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** Flat blend of an interface colour over the app ground: 13% on phones, a quieter 8% on TV. */
const cardBackground = (id: string, amount = 0.13): string => {
  const base = GEL[id] ?? tokens.color.accent;
  const [r, g, b] = parseHex(base);
  const [groundR, groundG, groundB] = parseHex(tokens.color.ground);
  const mix = (channel: number, ground: number) =>
    Math.round(channel * amount + ground * (1 - amount))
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

  // Greyed <-> active switch fades briefly instead of flashing.
  const tone = useRef(new Animated.Value(inactive ? 0 : 1)).current;
  useEffect(() => {
    Animated.timing(tone, { toValue: inactive ? 0 : 1, duration: motion.duration.fast, easing: motion.ease.out, useNativeDriver: true }).start();
  }, [inactive, tone]);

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
        style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: cardBackground(show.id, isTV ? 0.08 : 0.13), opacity: tone }]}
      />
      <Animated.View
        style={{
          flex: wide ? 0 : 1,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: tone.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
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
          textAlign: wide ? 'left' : 'center',
          ...(wide && { flex: 1, marginLeft: px(28), paddingRight: px(8) }),
          opacity: tone.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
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
      <Reveal index={index}>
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
      </Reveal>
    );
  }

  return (
    <Reveal index={index}>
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
    </Reveal>
  );
};

export default ShowCard;
