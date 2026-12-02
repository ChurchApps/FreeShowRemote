import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tokens } from '../theme/tokens';

export const GLOBAL_HEADER_BODY = 64;
export const PANEL_RADIUS = 32;

const TITLES: Record<string, 'app.name' | 'navigation.connect' | 'navigation.settings'> = {
  Interface: 'app.name',
  Connect: 'navigation.connect',
  Settings: 'navigation.settings',
};

const BAND_SOURCE = Image.resolveAssetSource(require('../../assets/worship-band.jpg'));

const HeaderBand: React.FC<{ headerHeight: number }> = ({ headerHeight }) => {
  const { width } = useWindowDimensions();
  const height = headerHeight + PANEL_RADIUS;
  const outer = `M0 0H${width}V${height}H0Z`;
  const panel = `M0 ${height}A${PANEL_RADIUS} ${PANEL_RADIUS} 0 0 1 ${PANEL_RADIUS} ${headerHeight}H${width - PANEL_RADIUS}A${PANEL_RADIUS} ${PANEL_RADIUS} 0 0 1 ${width} ${height}Z`;
  return (
    <Svg width={width} height={height} style={styles.band} pointerEvents="none">
      <Defs>
        <ClipPath id="band">
          <Path d={outer + panel} clipRule="evenodd" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#band)">
        <SvgImage href={BAND_SOURCE} width={width} height={height} preserveAspectRatio="xMidYMid slice" />
        <Rect width={width} height={height} fill="rgba(5,2,13,0.8)" />
      </G>
    </Svg>
  );
};

export const GlobalHeader: React.FC<{ route: string }> = ({ route }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const title = t(TITLES[route] ?? 'app.name');

  return (
    <View style={[styles.header, { paddingTop: insets.top, height: insets.top + GLOBAL_HEADER_BODY }]}>
      {route === 'Interface' && <HeaderBand headerHeight={insets.top + GLOBAL_HEADER_BODY} />}
      <View style={{ width: route === 'Interface' ? 40 : 0, overflow: 'hidden' }}>
        <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
      </View>
      <View style={[styles.titleSlot, { marginLeft: route === 'Interface' ? 10 : 0 }]}>
        <Text numberOfLines={1} accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 0 },
  band: { position: 'absolute', top: 0, left: 0 },
  logo: { width: 40, height: 30 },
  titleSlot: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.6, color: tokens.color.ink },
});

export default GlobalHeader;
