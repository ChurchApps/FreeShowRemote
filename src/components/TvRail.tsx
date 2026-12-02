import { MonitorPlay, SlidersHorizontal } from 'phosphor-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Image, Text, TVFocusGuideView, View } from 'react-native';

import { motion } from '../theme/motion';
import { tokens } from '../theme/tokens';
import TVFocusable from './TVFocusable';
import WifiGlyph from './WifiGlyph';

export const TV_RAIL_WIDTH = 148;
export const TV_RAIL_EXPANDED = 260;

const LOGO_W = 56;
const LOGO_H = 42;
// Centres the logo in the collapsed rail (148 wide, 14 padding each side), so it never moves when the rail opens.
const LOGO_LEFT = (TV_RAIL_WIDTH - LOGO_W) / 2 - 14;

/** The mark alone while the rail is closed; the name and "Remote" fade in beside it when it opens. */
const RailBrand: React.FC<{ expanded: boolean }> = ({ expanded }) => {
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(reveal, { toValue: expanded ? 1 : 0, duration: motion.duration.fast, easing: motion.ease.out, useNativeDriver: true }).start();
  }, [expanded, reveal]);
  return (
    <View style={{ height: 64, justifyContent: 'center', marginBottom: 20 }}>
      <Image source={require('../../assets/logo.png')} style={{ width: LOGO_W, height: LOGO_H, marginLeft: LOGO_LEFT }} resizeMode="contain" />
      <Animated.View style={{ position: 'absolute', left: LOGO_LEFT + LOGO_W + 14, opacity: reveal }} pointerEvents="none">
        <Text style={{ fontSize: 24, fontWeight: '800', color: tokens.color.ink, letterSpacing: -0.4 }} numberOfLines={1}>
          FreeShow
        </Text>
        <Text style={{ fontSize: 16, fontWeight: '600', color: tokens.color.inkDim, marginTop: -2 }} numberOfLines={1}>
          Remote
        </Text>
      </Animated.View>
    </View>
  );
};

interface TvRailProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
}

/** Slim TV rail: icons, labels revealed while focused, no glass and no status dots. */
const TvRail: React.FC<TvRailProps> = ({ currentRoute, onNavigate }) => {
  const { t } = useTranslation();
  const [expandedRoute, setExpandedRoute] = useState<string | null>(null);
  // While focus is outside the rail only the current tab can take it, so pressing Left from anywhere lands on the current tab instead of whichever one is nearest.
  const railFocused = expandedRoute !== null;
  // Focus moving between two tabs fires blur then focus; wait a beat before deciding the rail lost focus.
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleFocus = (route: string) => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setExpandedRoute(route);
  };
  const handleBlur = (route: string) => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    blurTimer.current = setTimeout(() => setExpandedRoute(current => (current === route ? null : current)), 80);
  };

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
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: expandedRoute ? TV_RAIL_EXPANDED : TV_RAIL_WIDTH,
          backgroundColor: tokens.color.surface,
          borderRightWidth: 1,
          borderRightColor: tokens.color.line,
          paddingVertical: 24,
          paddingHorizontal: 14,
          zIndex: 10,
        }}
      >
        <RailBrand expanded={!!expandedRoute} />

        <TVFocusGuideView autoFocus style={{ gap: 10 }}>
          {items.map(({ route, label, Icon }) => {
            const isActive = currentRoute === route;
            const expanded = expandedRoute === route;
            const color = isActive ? tokens.color.accent : tokens.color.inkDim;

            return (
              <TVFocusable
                key={route}
                onPress={() => onNavigate(route)}
                onFocus={() => handleFocus(route)}
                onBlur={() => handleBlur(route)}
                hasTVPreferredFocus={isActive}
                focusRadius={18}
                style={{
                  height: expanded ? 84 : 96,
                  borderRadius: 18,
                  flexDirection: expanded ? 'row' : 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: expanded ? 16 : 10,
                  backgroundColor: isActive ? 'rgba(255,255,255,0.07)' : 'transparent',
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
        </TVFocusGuideView>
      </View>
    </View>
  );
};

export default TvRail;
