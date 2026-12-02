import React, { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '../../theme/tokens';
import { DeviceMeta, deviceKind } from '../../utils/deviceKind';
import CrossfadeText from '../CrossfadeText';
import PillButton from '../PillButton';
import RevealRow from './RevealRow';
import ConnectRadar, { RadarDevice } from './radar/ConnectRadar';

export type ScanCardState = 'idle' | 'scanning' | 'done' | 'empty' | 'unavailable';

export interface HeroItem {
  /** Stable identity; also decides the computer's slot on the radar. */
  key: string;
  name: string;
  meta?: DeviceMeta;
  /** The row to show in the list. */
  row: React.ReactNode;
}

interface ConnectHeroProps {
  state: ScanCardState;
  count?: number;
  onPress: () => void;
  errorText?: string | null;
  onRetry?: () => void;
  /** Computers found so far. Each appears as a node on the radar and as a row, at the same moment. */
  items?: HeroItem[];
  /** Secondary actions, kept above the list so a growing list never pushes them down. */
  actions?: React.ReactNode;
  /** Layout scale; tablets and TV pass more than 1. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}


/**
 * Phone Connect hero. The geometry is identical in every state (radar, text block, button), so
 * pressing Search never moves anything. Found computers are the only thing that grows, and they
 * grow downward at the end of the page.
 */
const ConnectHero: React.FC<ConnectHeroProps> = ({
  state,
  count = 0,
  onPress,
  errorText,
  onRetry,
  items = [],
  actions,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const styles = useMemo(() => createStyles(scale), [scale]);
  const { t } = useTranslation();
  const scanning = state === 'scanning';
  const offline = state === 'unavailable';
  const empty = state === 'empty';

  // Computers already listed when the screen opens appear in place; only later arrivals animate.
  const initialKeys = useRef<Set<string> | null>(null);
  if (initialKeys.current === null) initialKeys.current = new Set(items.map(item => item.key));
  const isNew = (key: string) => !initialKeys.current!.has(key);

  const devices = useMemo<RadarDevice[]>(
    () => items.map(item => ({ key: item.key, kind: deviceKind(item.name, item.meta), animate: isNew(item.key) })),
    [items.map(item => item.key).join('|')]
  );

  const title = offline
    ? t('scanCard.offlineTitle')
    : empty
      ? t('scanCard.noComputersTitle')
      : scanning && count === 0
        ? t('scanCard.searchingTitle')
        : count > 0
          ? count === 1
            ? t('scanCard.foundOne', { count })
            : t('scanCard.foundMany', { count })
          : t('scanCard.idleTitle');

  const subtitle = offline
    ? t('scanCard.offlineBody')
    : empty
      ? t('scanCard.emptyBody')
      : scanning
        ? t('scanCard.searchingSubtitle')
        : count > 0
          ? t('scanCard.foundSubtitle')
          : t('scanCard.idleSubtitle');

  const buttonLabel = scanning ? t('scanCard.stopSearching') : state === 'idle' ? t('scanCard.search') : t('scanCard.searchAgain');
  const primary = !scanning;

  return (
    <View>
      <ConnectRadar scanning={scanning} devices={devices} scale={scale} />

      {/* Fixed-height text block: title and subtitle (or error) swap in place without moving the button. */}
      <View style={styles.textBlock}>
        <CrossfadeText
          contentKey={title}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={styles.title}
        >
          {title}
        </CrossfadeText>
        <View style={styles.subtitleWrap}>
          <CrossfadeText
            contentKey={errorText ? `error:${errorText}` : subtitle}
            numberOfLines={3}
            style={[styles.subtitle, !!errorText && { color: tokens.color.danger }]}
          >
            {errorText ?? subtitle}
            {!!errorText && !!onRetry && (
              <Text onPress={onRetry} style={styles.retry}>
                {'  '}
                {t('scanCard.tryAgain')}
              </Text>
            )}
          </CrossfadeText>
        </View>
      </View>

      <View style={[styles.buttonWrap, primary && styles.buttonGlow]}>
        <PillButton
          label={buttonLabel}
          onPress={onPress}
          kind={primary ? 'primary' : 'quiet'}
          hasTVPreferredFocus={hasTVPreferredFocus}
        />
      </View>

      {!!actions && <View style={styles.actions}>{actions}</View>}

      {items.length > 0 && (
        <View style={styles.panel}>
          {items.map((item, index) => (
            <View key={item.key} style={index > 0 ? styles.divider : undefined}>
              <RevealRow animate={isNew(item.key)}>{item.row}</RevealRow>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const createStyles = (scale: number) => {
  const px = (value: number) => Math.round(value * scale);
  return StyleSheet.create({
    textBlock: { height: px(104), alignItems: 'center', paddingHorizontal: px(12), marginTop: px(4) },
    title: {
      fontSize: px(28),
      lineHeight: px(34),
      fontWeight: '700',
      letterSpacing: -0.8 * scale,
      color: tokens.color.ink,
      textAlign: 'center',
    },
    subtitleWrap: { marginTop: px(8), maxWidth: px(320) },
    subtitle: { fontSize: px(15), lineHeight: px(21), color: tokens.color.inkDim, textAlign: 'center' },
    retry: { fontWeight: '700', color: tokens.color.ink },
    buttonWrap: { alignSelf: 'center', marginTop: px(10), width: px(220) },
    buttonGlow: {
      shadowColor: tokens.color.accent,
      shadowOpacity: 0.3,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 8 },
    },
    actions: { marginTop: px(28) },
    panel: {
      marginTop: px(20),
      borderRadius: Math.round(tokens.radius.card * scale),
      backgroundColor: 'rgba(255,255,255,0.035)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',
      overflow: 'hidden',
    },
    divider: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)' },
  });
};

export default ConnectHero;
