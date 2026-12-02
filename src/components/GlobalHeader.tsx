import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useConnection } from '../contexts';
import { tokens } from '../theme/tokens';
import CrossfadeText from './CrossfadeText';
import PressScale from './PressScale';

/** Height of the header below the status bar. Screens size themselves against this. */
export const GLOBAL_HEADER_BODY = 64;
/** Radius of the content panel's curved top edge. */
export const PANEL_RADIUS = 32;

const TITLES: Record<string, 'app.name' | 'navigation.connect' | 'navigation.settings'> = {
  Interface: 'app.name',
  Connect: 'navigation.connect',
  Settings: 'navigation.settings',
};

/**
 * The phone's persistent header. It stays put while screens scroll underneath its curved panel and
 * only its title changes (a quick crossfade), so switching tabs never moves the chrome.
 */
export const GlobalHeader: React.FC<{ route: string; onStatusPress: () => void }> = ({ route, onStatusPress }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { state } = useConnection();
  const connected = state.isConnected;
  const title = t(TITLES[route] ?? 'app.name');

  return (
    <View style={[styles.header, { paddingTop: insets.top, height: insets.top + GLOBAL_HEADER_BODY }]}>
      <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
      <View style={styles.titleSlot}>
        <CrossfadeText contentKey={title} numberOfLines={1} style={styles.title}>
          {title}
        </CrossfadeText>
      </View>
      <PressScale
        onPress={onStatusPress}
        accessibilityRole="button"
        accessibilityLabel={t('navigation.connect')}
        style={styles.status}
      >
        <View style={[styles.dot, { backgroundColor: connected ? tokens.color.accent : tokens.color.inkFaint }]} />
      </PressScale>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 10,
  },
  logo: { width: 40, height: 30 },
  titleSlot: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.6, color: tokens.color.ink },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    width: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: tokens.radius.pill,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});

export default GlobalHeader;
