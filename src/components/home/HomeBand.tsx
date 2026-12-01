import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tokens } from '../../theme/tokens';

const BAND_BODY = 116;
export const BAND_OVERLAP = 46;

interface HomeBandProps {
  title: string;
}

/** Photo band at the top of Home: dimmed crowd photo, logo and title, curved bottom edge. */
const HomeBand: React.FC<HomeBandProps> = ({ title }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.band, { height: insets.top + BAND_BODY }]}>
      <Image
        source={require('../../../assets/worship-band.jpg')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.dim} />
      <View style={[styles.row, { paddingTop: insets.top + 10 }]}>
        <Image source={require('../../../assets/app-icon.png')} style={styles.logo} resizeMode="cover" />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  band: {
    marginHorizontal: -16,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    overflow: 'hidden',
    backgroundColor: tokens.color.wallSlate,
  },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5,2,13,0.8)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.65,
    color: tokens.color.ink,
  },
});

export default HomeBand;
