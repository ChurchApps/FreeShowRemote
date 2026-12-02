import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tokens } from '../theme/tokens';

/** Height of the header below the status bar. Screens size themselves against this. */
export const GLOBAL_HEADER_BODY = 64;
/** Radius of the content panel's curved top edge. */
export const PANEL_RADIUS = 32;

const TITLES: Record<string, 'navigation.home' | 'navigation.connect' | 'navigation.settings'> = {
  Interface: 'navigation.home',
  Connect: 'navigation.connect',
  Settings: 'navigation.settings',
};

/**
 * The phone's persistent header. It stays put while screens scroll underneath its curved panel and
 * only its title changes (instantly), so switching tabs never moves the chrome.
 */
export const GlobalHeader: React.FC<{ route: string }> = ({ route }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const title = t(TITLES[route] ?? 'navigation.home');

  return (
    <View style={[styles.header, { paddingTop: insets.top, height: insets.top + GLOBAL_HEADER_BODY }]}>
      {route === 'Interface' && <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />}
      <View style={styles.titleSlot}>
        <Text numberOfLines={1} accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 10 },
  logo: { width: 40, height: 30 },
  titleSlot: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.6, color: tokens.color.ink },
});

export default GlobalHeader;
