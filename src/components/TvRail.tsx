import { MonitorPlay, SlidersHorizontal } from 'phosphor-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Image, Text, View } from 'react-native';

import { motion } from '../theme/motion';
import { tokens } from '../theme/tokens';
import TVFocusable from './TVFocusable';
import WifiGlyph from './WifiGlyph';

export const TV_RAIL_WIDTH = 148;
export const TV_RAIL_EXPANDED = 260;

interface TvRailProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
}

/** Slim TV rail: icons, labels revealed while focused, no glass and no status dots. */
const TvRail: React.FC<TvRailProps> = ({ currentRoute, onNavigate }) => {
  const { t } = useTranslation();
  const [expandedRoute, setExpandedRoute] = useState<string | null>(null);
  const widthAnim = useRef(new Animated.Value(TV_RAIL_WIDTH)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: expandedRoute ? TV_RAIL_EXPANDED : TV_RAIL_WIDTH,
      duration: motion.duration.fast,
      easing: motion.easing.out,
      useNativeDriver: false,
    }).start();
  }, [expandedRoute, widthAnim]);

  const items = [
    {
      route: 'Interface',
      label: t('navigation.screens'),
      Icon: MonitorPlay,
    },
    {
      route: 'Connect',
      label: t('navigation.connect'),
      Icon: null,
    },
    {
      route: 'Settings',
      label: t('navigation.settings'),
      Icon: SlidersHorizontal,
    },
  ];

  return (
    <View style={{ width: TV_RAIL_WIDTH }}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: widthAnim,
          backgroundColor: tokens.color.surface,
          borderRightWidth: 1,
          borderRightColor: tokens.color.line,
          paddingVertical: 24,
          paddingHorizontal: 14,
          zIndex: 10,
        }}
      >
        <View style={{ height: 80, alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
          <Image source={require('../../assets/logo.png')} style={{ width: 96, height: 72 }} resizeMode="contain" />
        </View>

        <View style={{ gap: 10 }}>
          {items.map(({ route, label, Icon }) => {
            const isActive = currentRoute === route;
            const expanded = expandedRoute === route;
            const color = isActive ? tokens.color.accent : tokens.color.inkDim;

            return (
              <TVFocusable
                key={route}
                onPress={() => onNavigate(route)}
                onFocus={() => setExpandedRoute(route)}
                onBlur={() => setExpandedRoute(current => (current === route ? null : current))}
                hasTVPreferredFocus={isActive}
                focusRadius={18}
                style={{
                  height: expanded ? 84 : 96,
                  borderRadius: 18,
                  flexDirection: expanded ? 'row' : 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: expanded ? 16 : 10,
                  backgroundColor: isActive ? 'rgba(240,0,140,0.14)' : 'transparent',
                }}
              >
                <View style={{ width: 44, alignItems: 'center', justifyContent: 'center' }}>
                  {Icon ? (
                    <Icon size={30} color={color} weight={isActive ? 'bold' : 'regular'} />
                  ) : (
                    <WifiGlyph size={30} color={color} strokeWidth={isActive ? 2.6 : 2} />
                  )}
                </View>

                <Text
                  style={{
                    marginLeft: expanded ? 12 : 0,
                    marginTop: expanded ? 0 : 6,
                    fontSize: expanded ? 22 : 19,
                    fontWeight: isActive ? 'bold' : '600',
                    color: isActive ? tokens.color.ink : tokens.color.inkDim,
                    textAlign: 'center',
                  }}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </TVFocusable>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
};

export default TvRail;
