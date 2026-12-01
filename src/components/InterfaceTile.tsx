import { Code, Desktop, Play, Prohibit, Sliders, Television } from 'phosphor-react-native';
import React from 'react';
import { View } from 'react-native';

import { tokens } from '../theme/tokens';

const ICONS: Record<string, React.ComponentType<{ size: number; color: string; weight: 'bold' }>> = {
  none: Prohibit,
  remote: Play,
  stage: Desktop,
  control: Sliders,
  output: Television,
  api: Code,
};

/** Round tile with the interface's icon in its colour; the one marker used for interfaces everywhere. */
const InterfaceTile: React.FC<{ id: string; size?: number }> = ({ id, size = 36 }) => {
  const Icon = ICONS[id] ?? Code;
  const neutral = id === 'none';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: neutral ? tokens.color.surface2 : (tokens.color.gel as Record<string, string>)[id] ?? tokens.color.accent,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={Math.round(size * 0.55)} color={neutral ? tokens.color.inkDim : tokens.color.ground} weight="bold" />
    </View>
  );
};

export default InterfaceTile;
