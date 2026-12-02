import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tokens } from '../theme/tokens';

export const GLOBAL_HEADER_BODY = 64;
export const PANEL_RADIUS = 32;

const TITLES: Record<string, 'app.name' | 'navigation.connect' | 'navigation.settings'> = {
  Interface: 'app.name',
  Connect: 'navigation.connect',
  Settings: 'navigation.settings',
};

export const GlobalHeader: React.FC<{ route: string }> = ({ route }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const title = t(TITLES[route] ?? 'app.name');

  return (
    <View style={[styles.header, { paddingTop: insets.top, height: insets.top + GLOBAL_HEADER_BODY }]}>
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
  logo: { width: 40, height: 30 },
  titleSlot: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.6, color: tokens.color.ink },
});

export default GlobalHeader;
