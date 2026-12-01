import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface WifiGlyphProps {
  size?: number;
  color: string;
  strokeWidth?: number;
}

/** Simple three-arc Wi-Fi mark drawn with plain strokes. */
export const WifiGlyph: React.FC<WifiGlyphProps> = ({ size = 24, color, strokeWidth = 2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
    <Path d="M2 9a15 15 0 0 1 20 0" />
    <Path d="M5.5 12.5a10 10 0 0 1 13 0" />
    <Path d="M9 16a5 5 0 0 1 6 0" />
    <Circle cx={12} cy={19.5} r={1} fill={color} stroke="none" />
  </Svg>
);

export default WifiGlyph;
