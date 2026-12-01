import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { tokens } from '../../theme/tokens';
import { ShowOption } from '../../types';
import { getDeviceType } from '../../utils/navigationUtils';
import TVFocusable from '../TVFocusable';
import ShowCardArt from './ShowCardArt';

interface ShowCardProps {
  show: ShowOption;
  width: number;
  onPress: () => void;
  onLongPress: () => void;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}

const GEL: Record<string, string> = {
  remote: tokens.color.gel.remote,
  stage: tokens.color.gel.stage,
  control: tokens.color.gel.control,
  output: tokens.color.gel.output,
};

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
  onPress,
  onLongPress,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const isDisabled = !show.port || show.port === 0;
  const px = (value: number) => Math.round(value * scale);

  const artWidth = Math.round((width - px(24)) * 0.88);
  const radius = Math.round(tokens.radius.card * scale);

  const body = (
    <>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
        <ShowCardArt id={show.id} width={artWidth} />
      </View>
      <Text
        style={{
          fontSize: px(18),
          fontWeight: '700',
          color: tokens.color.ink,
          textAlign: 'center',
        }}
        numberOfLines={1}
      >
        {t(`interfaces.${show.id}.title`, { defaultValue: show.title })}
      </Text>
    </>
  );

  const shellStyle = {
    width,
    height: px(228),
    borderRadius: radius,
    paddingHorizontal: px(12),
    paddingTop: px(16),
    paddingBottom: px(18),
    backgroundColor: cardBackground(show.id),
    opacity: isDisabled ? 0.45 : 1,
  };

  if (isTV) {
    return (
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
    );
  }

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      accessibilityRole="button"
      accessibilityLabel={t(`interfaces.${show.id}.title`, { defaultValue: show.title })}
      style={({ pressed }) => [shellStyle, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      {body}
    </Pressable>
  );
};

export default ShowCard;
