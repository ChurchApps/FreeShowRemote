import React, { useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { tokens } from '../../../theme/tokens';
import { DeviceKind } from '../../../utils/deviceKind';
import WifiGlyph from '../../WifiGlyph';
import RadarBackdrop from './RadarBackdrop';
import RadarNode from './RadarNode';
import SearchPulses from './SearchPulses';
import Stars from './Stars';
import { useTabVisible } from '../../../utils/tabVisibility';
import { assignSlots, radarGeometry } from './layout';

export interface RadarDevice {
  key: string;
  kind: DeviceKind;
  /** False when the computer was already listed on first render. */
  animate: boolean;
  selected?: boolean;
}

interface ConnectRadarProps {
  scanning: boolean;
  devices: RadarDevice[];
  scale?: number;
  /** Tapping the centre searches again. */
  onDiscPress?: () => void;
  discLabel?: string;
}

/**
 * The Connect hero. Neutral while idle and searching; pink appears only when something is found.
 * Fixed size, so no state change can move anything around it.
 */
const ConnectRadar: React.FC<ConnectRadarProps> = ({ scanning, devices, scale = 1, onDiscPress, discLabel }) => {
  const visible = useTabVisible();
  const animating = scanning && visible;
  const geometry = useMemo(() => radarGeometry(scale), [scale]);
  const slots = useRef(new Map<string, number>());
  slots.current = assignSlots(slots.current, devices.map(device => device.key));

  return (
    <View style={{ width: geometry.stage, height: geometry.stage, alignSelf: 'center' }}>
      <RadarBackdrop geometry={geometry} />
      <Stars active={animating} geometry={geometry} />
      <SearchPulses active={animating} geometry={geometry} />

      <Pressable
        disabled={!onDiscPress}
        onPress={onDiscPress}
        accessibilityRole="button"
        accessibilityLabel={discLabel}
        style={({ pressed }) => [
          styles.disc,
          pressed && { opacity: 0.7 },
          {
            left: (geometry.stage - geometry.disc) / 2,
            top: (geometry.stage - geometry.disc) / 2,
            width: geometry.disc,
            height: geometry.disc,
            borderRadius: geometry.disc / 2,
          },
        ]}
      >
        <WifiGlyph size={Math.round(36 * scale)} color={tokens.color.ink} strokeWidth={1.75} />
      </Pressable>

      {devices.map(device => {
        const slot = slots.current.get(device.key);
        if (slot === undefined) return null;
        const { x, y } = geometry.slots[slot];
        return <RadarNode key={device.key} kind={device.kind} x={x} y={y} animate={device.animate} selected={device.selected} geometry={geometry} />;
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  disc: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
});

export default React.memo(ConnectRadar);
