import { BlurView } from 'expo-blur';
import { MonitorPlay, SlidersHorizontal } from 'phosphor-react-native';
import WifiGlyph from './WifiGlyph';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tokens } from '../theme/tokens';

interface FloatingTabBarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
}

const ACTIVE_COLOR = tokens.color.accent;
const INACTIVE_COLOR = 'rgba(240,240,255,0.62)';

/** Phone-only floating capsule navigation. */
const FloatingTabBar: React.FC<FloatingTabBarProps> = ({ currentRoute, onNavigate }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const barWidth = Math.min(300, windowWidth - 90);

  const items = [
    { route: 'Interface', label: t('navigation.screens'), Icon: MonitorPlay },
    { route: 'Connect', label: t('navigation.connect'), Icon: ({ size, color }: { size: number; color: string; weight?: string }) => <WifiGlyph size={size} color={color} /> },
    { route: 'Settings', label: t('navigation.settings'), Icon: SlidersHorizontal },
  ];

  return (
    <View
      style={[
        styles.shell,
        { width: barWidth, left: (windowWidth - barWidth) / 2, bottom: insets.bottom + 24 },
      ]}
    >
      <BlurView intensity={40} tint="dark" style={styles.blur}>
        {items.map(({ route, label, Icon }) => {
          const isActive = currentRoute === route;
          const color = isActive ? ACTIVE_COLOR : INACTIVE_COLOR;

          return (
            <Pressable
              key={route}
              onPress={() => onNavigate(route)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
              style={({ pressed }) => [
                styles.item,
                isActive && styles.itemActive,
                pressed && styles.itemPressed,
              ]}
            >
              <Icon size={22} color={color} weight={route === 'Connect' ? 'bold' : 'duotone'} />
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </BlurView>
    </View>
  );
};

const styles = StyleSheet.create({
  shell: {
    position: 'absolute',
    height: 68,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  blur: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    backgroundColor: 'rgba(40,38,52,0.55)',
  },
  item: {
    flex: 1,
    height: 56,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  itemActive: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  itemPressed: {
    opacity: 0.7,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
});

export default FloatingTabBar;
