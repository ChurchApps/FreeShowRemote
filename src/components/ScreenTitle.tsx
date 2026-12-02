import React from 'react';
import { Image, Text, View } from 'react-native';

import { tokens } from '../theme/tokens';

/** Large screen heading, optionally led by the FreeShow logo. On TV it sits in an 80px band so it lines up with the rail logo. */
const ScreenTitle: React.FC<{ title: string; scale: number; tv?: boolean; logo?: boolean; inline?: boolean }> = ({ title, scale, tv = false, logo = false, inline = false }) => (
  <View
    style={{
      height: tv ? 80 : undefined,
      flexDirection: 'row',
      alignItems: 'center',
      gap: Math.round(12 * scale),
      // Inline titles sit beside a button; the caller owns the spacing so the two centre on each other.
      marginBottom: inline ? 0 : tv ? 12 : Math.round(18 * scale),
    }}
  >
    {logo && (
      <Image
        source={require('../../assets/logo.png')}
        style={{ width: Math.round(48 * scale), height: Math.round(36 * scale), marginLeft: Math.round(4 * scale) }}
        resizeMode="contain"
      />
    )}
    <Text
      accessibilityRole="header"
      style={{
        fontSize: Math.round(34 * scale),
        // Same height as the 44px round buttons it sits next to, so centring is exact.
        ...(inline && { lineHeight: Math.round(44 * scale), includeFontPadding: false }),
        fontWeight: '700',
        letterSpacing: -1.02 * scale,
        color: tokens.color.ink,
        marginHorizontal: logo ? 0 : Math.round(4 * scale),
      }}
    >
      {title}
    </Text>
  </View>
);

export default ScreenTitle;
