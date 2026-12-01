import React from 'react';
import { Text, View } from 'react-native';

import { tokens } from '../theme/tokens';

/** Large screen heading. On TV it sits in an 80px band so it lines up with the rail logo. */
const ScreenTitle: React.FC<{ title: string; scale: number; tv?: boolean }> = ({ title, scale, tv = false }) => (
  <View style={{ height: tv ? 80 : undefined, justifyContent: 'center', marginBottom: tv ? 12 : Math.round(18 * scale) }}>
    <Text
      accessibilityRole="header"
      style={{
        fontSize: Math.round(34 * scale),
        fontWeight: '700',
        letterSpacing: -1.02 * scale,
        color: tokens.color.ink,
        marginHorizontal: Math.round(4 * scale),
      }}
    >
      {title}
    </Text>
  </View>
);

export default ScreenTitle;
