import React from 'react';
import { Circle, Rect, Svg } from 'react-native-svg';
import { DesktopTower, Laptop, Monitor } from 'phosphor-react-native';

import { DeviceKind } from '../utils/deviceKind';

const ICON_COLOR = '#e6e8f2';

interface DeviceIconProps {
  kind: DeviceKind;
  size?: number;
  color?: string;
}

/** Flat device glyph used by the connected-computer card. */
export const DeviceIcon: React.FC<DeviceIconProps> = ({
  kind,
  size = 60,
  color = ICON_COLOR,
}) => {
  if (kind === 'mini') {
    return (
      <Svg width={size} height={size} viewBox="0 0 256 256">
        <Rect x={32} y={88} width={192} height={88} rx={28} fill={color} opacity={0.2} />
        <Rect
          x={32}
          y={88}
          width={192}
          height={88}
          rx={28}
          fill="none"
          stroke={color}
          strokeWidth={16}
        />
        <Circle cx={128} cy={148} r={6} fill={color} />
      </Svg>
    );
  }

  const Icon = kind === 'laptop' ? Laptop : kind === 'tower' ? DesktopTower : Monitor;

  return <Icon size={size} color={color} weight="duotone" />;
};

export default DeviceIcon;
