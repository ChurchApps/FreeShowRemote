import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { RadarGeometry } from './layout';

/** Static, neutral backdrop: a faint bloom and three hairline rings. Drawn once, never animated. */
const RadarBackdrop: React.FC<{ geometry: RadarGeometry }> = ({ geometry }) => {
  const { stage } = geometry;
  const bloom = stage * 1.5;
  const bloomOffset = -(bloom - stage) / 2;
  return (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width={bloom} height={bloom} style={{ position: 'absolute', left: bloomOffset, top: bloomOffset }}>
      <Defs>
        <RadialGradient id="radarBloom" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.08} />
          <Stop offset="0.55" stopColor="#ffffff" stopOpacity={0.02} />
          <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="50%" cy="50%" r="50%" fill="url(#radarBloom)" />
    </Svg>

    {geometry.rings.map(fraction => {
      const size = stage * fraction;
      return (
        <View
          key={fraction}
          style={{
            position: 'absolute',
            left: (stage - size) / 2,
            top: (stage - size) / 2,
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: StyleSheet.hairlineWidth * 1.5,
            borderColor: 'rgba(255,255,255,0.1)',
          }}
        />
      );
    })}
  </View>
  );
};

export default React.memo(RadarBackdrop);
