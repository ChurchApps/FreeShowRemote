import { MonitorPlay, SlidersHorizontal } from 'phosphor-react-native';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { motion, useReducedMotion } from '../theme/motion';
import { tokens } from '../theme/tokens';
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

/** Floating capsule navigation: the active pill springs between tabs, colours cross-fade. */
const FloatingTabBar: React.FC<FloatingTabBarProps> = ({ currentRoute, onNavigate, wide = false }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();

  const barWidth = wide ? windowWidth - 64 : Math.min(300, windowWidth - 90);
  const barHeight = wide ? 76 : 68;
  const itemHeight = wide ? 62 : 56;
  const pad = wide ? 8 : 6;
  const itemWidth = (barWidth - 2 - pad * 2) / ROUTES.length;

  const activeIndex = Math.max(0, ROUTES.findIndex(item => item.route === currentRoute));
  const position = useRef(new Animated.Value(activeIndex)).current;
  const fades = useRef(ROUTES.map((_, index) => new Animated.Value(index === activeIndex ? 1 : 0))).current;

  useEffect(() => {
    if (reduced) {
      position.setValue(activeIndex);
      fades.forEach((fade, index) => fade.setValue(index === activeIndex ? 1 : 0));
      return;
    }
    Animated.spring(position, { toValue: activeIndex, useNativeDriver: true, ...motion.spring.settle }).start();
    fades.forEach((fade, index) =>
      Animated.timing(fade, {
        toValue: index === activeIndex ? 1 : 0,
        duration: motion.duration.fast,
        easing: motion.easing.out,
        useNativeDriver: true,
      }).start()
    );
  }, [activeIndex, reduced, position, fades]);

  return (
    <View
      style={[
        styles.shell,
        { width: barWidth, height: barHeight, left: (windowWidth - barWidth) / 2, bottom: insets.bottom + 24 },
      ]}
    >
      <View style={[styles.inner, { paddingHorizontal: pad }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            {
              left: pad,
              top: (barHeight - 2 - itemHeight) / 2,
              width: itemWidth,
              height: itemHeight,
              transform: [
                {
                  translateX: position.interpolate({
                    inputRange: [0, 1, 2],
                    outputRange: [0, itemWidth, itemWidth * 2],
                  }),
                },
              ],
            },
          ]}
        />
        {ROUTES.map(({ route, labelKey, Icon }, index) => {
          const label = t(labelKey);
          return (
            <PressScale
              key={route}
              onPress={() => onNavigate(route)}
              accessibilityRole="button"
              accessibilityState={{ selected: index === activeIndex }}
              accessibilityLabel={label}
              style={[styles.item, { height: itemHeight }]}
            >
              <TabContent Icon={Icon} label={label} color={tokens.color.inkDim} wide={wide} />
              <Animated.View pointerEvents="none" style={[styles.overlay, { opacity: fades[index] }]}>
                <TabContent Icon={Icon} label={label} color={tokens.color.accent} wide={wide} />
              </Animated.View>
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
  pill: {
    position: 'absolute',
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
  },
  item: {
    flex: 1,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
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
