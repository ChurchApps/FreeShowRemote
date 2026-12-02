import { MonitorPlay, SlidersHorizontal } from 'phosphor-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tokens } from '../theme/tokens';
import { useKeyboardInset } from './KeyboardInset';
import PressScale from './PressScale';
import WifiGlyph from './WifiGlyph';

interface FloatingTabBarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  /** Tablet: full-width, slightly larger bar. */
  wide?: boolean;
}

type GlyphProps = { size: number; color: string; weight?: 'duotone' | 'bold' };

const ConnectGlyph: React.FC<GlyphProps> = ({ size, color }) => <WifiGlyph size={size} color={color} strokeWidth={2.4} />;

const ROUTES = [
  { route: 'Interface', labelKey: 'navigation.screens', Icon: MonitorPlay as React.ComponentType<GlyphProps> },
  { route: 'Connect', labelKey: 'navigation.connect', Icon: ConnectGlyph },
  { route: 'Settings', labelKey: 'navigation.settings', Icon: SlidersHorizontal as React.ComponentType<GlyphProps> },
] as const;

const TabContent: React.FC<{ Icon: React.ComponentType<GlyphProps>; label: string; color: string; wide: boolean }> = ({
  Icon,
  label,
  color,
  wide,
}) => (
  <View style={styles.content}>
    <Icon size={wide ? 24 : 22} color={color} weight="duotone" />
    <Text style={[styles.label, { color, fontSize: wide ? 12 : 11 }]} numberOfLines={1}>
      {label}
    </Text>
  </View>
);

/** Floating capsule navigation; the active tab switches instantly. */
const FloatingTabBar: React.FC<FloatingTabBarProps> = ({ currentRoute, onNavigate, wide = false }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const keyboardInset = useKeyboardInset();

  const barWidth = wide ? windowWidth - 64 : Math.min(300, windowWidth - 90);
  const barHeight = wide ? 76 : 68;
  const itemHeight = wide ? 62 : 56;
  const pad = wide ? 8 : 6;

  const activeIndex = Math.max(0, ROUTES.findIndex(item => item.route === currentRoute));
  // The bar floats over the page; with the keyboard up it would sit on top of the field being typed in.
  if (keyboardInset > 0) return null;

  return (
    <View
      style={[
        styles.shell,
        { width: barWidth, height: barHeight, left: (windowWidth - barWidth) / 2, bottom: insets.bottom + 24 },
      ]}
    >
      <View style={[styles.inner, { paddingHorizontal: pad }]}>
        {ROUTES.map(({ route, labelKey, Icon }, index) => {
          const label = t(labelKey);
          const active = index === activeIndex;
          return (
            <PressScale
              key={route}
              onPress={() => onNavigate(route)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              style={[styles.item, { height: itemHeight }, active && styles.itemActive]}
            >
              <TabContent Icon={Icon} label={label} color={active ? tokens.color.accent : tokens.color.inkDim} wide={wide} />
            </PressScale>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  shell: {
    position: 'absolute',
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    borderColor: tokens.color.line,
    backgroundColor: tokens.color.surface,
    overflow: 'hidden',
  },
  inner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    flex: 1,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemActive: {
    backgroundColor: tokens.color.surface2,
  },
  content: {
    alignItems: 'center',
    gap: 3,
  },
  label: {
    fontWeight: 'bold',
  },
});

export default FloatingTabBar;
