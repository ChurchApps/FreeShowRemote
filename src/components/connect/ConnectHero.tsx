import React, { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutAnimation, StyleSheet, Text, View } from 'react-native';
import { getDeviceType } from '../../utils/navigationUtils';
import { tokens } from '../../theme/tokens';
import { DeviceMeta, deviceKind } from '../../utils/deviceKind';
import { motion } from '../../theme/motion';
import CrossfadeText from '../CrossfadeText';
import PillButton from '../PillButton';
import ListPlaceholder from './ListPlaceholder';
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
  /** Start, stop or restart the search. */
  onPress: () => void;
  errorText?: string | null;
  onRetry?: () => void;
  /** Computers found so far. Each appears as a node on the radar and as a row, at the same moment. */
  items?: HeroItem[];
  /** The computer the main button connects to. When set, the button reads "Connect to <name>". */
  selected?: { key: string; name: string } | null;
  onConnect?: () => void;
  connecting?: boolean;
  /** Secondary actions, kept above the list so a growing list never pushes them down. */
  actions?: React.ReactNode;
  /** Layout scale; tablets and TV pass more than 1. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
}

/** Rows grow the list smoothly instead of jumping. */
const GROW = LayoutAnimation.create(motion.duration.enter, LayoutAnimation.Types.easeOut, LayoutAnimation.Properties.opacity);

/**
 * Phone, tablet and TV Connect hero. The geometry is identical in every state (radar, text block,
 * button, list slot), so pressing Search never moves anything. The only thing that grows is the
 * list, downward, with a short layout animation.
 */
const ConnectHero: React.FC<ConnectHeroProps> = ({
  state,
  count = 0,
  onPress,
  errorText,
  onRetry,
  items = [],
  selected = null,
  onConnect,
  connecting = false,
  actions,
  scale = 1,
  hasTVPreferredFocus = false,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const styles = useMemo(() => createStyles(scale), [scale]);
  const scanning = state === 'scanning';
  const offline = state === 'unavailable';
  const empty = state === 'empty';

  // Computers already listed when the screen opens appear in place; only later arrivals animate.
  const initialKeys = useRef<Set<string> | null>(null);
  if (initialKeys.current === null) initialKeys.current = new Set(items.map(item => item.key));
  const isNew = (key: string) => !initialKeys.current!.has(key);

  // Let the list (and anything below it) glide when the number of rows changes.
  const previousCount = useRef(items.length);
  if (previousCount.current !== items.length) {
    if (items.length > previousCount.current && previousCount.current > 0) LayoutAnimation.configureNext(GROW);
    previousCount.current = items.length;
  }

  const selectedKey = selected?.key;
  const devices = useMemo<RadarDevice[]>(
    () =>
      items.map(item => ({
        key: item.key,
        kind: deviceKind(item.name, item.meta),
        animate: isNew(item.key),
        selected: item.key === selectedKey,
      })),
    [items.map(item => item.key).join('|'), selectedKey]
  );

  const hasTarget = !!selected && !offline;

  // The button row glides between "Stop searching" and "Search again | Connect" instead of snapping.
  const splitRow = hasTarget && !!onConnect;
  const previousSplit = useRef(splitRow);
  if (previousSplit.current !== splitRow) {
    LayoutAnimation.configureNext(LayoutAnimation.create(motion.duration.base, LayoutAnimation.Types.easeOut, LayoutAnimation.Properties.opacity));
    previousSplit.current = splitRow;
  }

  const title = offline
    ? t('scanCard.offlineTitle')
    : empty
      ? t('scanCard.noComputersTitle')
      : hasTarget && count === 1
        ? selected!.name
        : count > 0
          ? count === 1
            ? t('scanCard.foundOne', { count })
            : t('scanCard.foundMany', { count })
          : scanning
            ? t('scanCard.searchingTitle')
            : t('scanCard.idleTitle');

  const subtitle = offline
    ? t('scanCard.offlineBody')
    : empty
      ? t('scanCard.emptyBody')
      : connecting && selected
        ? t('scanCard.connectingTo', { name: selected.name })
        : hasTarget
          ? count === 1
            ? t('scanCard.readyToConnect')
            : t('scanCard.chooseOne')
          : scanning
            ? t('scanCard.searchingSubtitle')
            : count > 0
              ? t('scanCard.foundSubtitle')
              : t('scanCard.idleSubtitle');

  // Once something is found, searching again is a quiet inline link and Connect leads.
  const showSearchAgain = count > 0 && !scanning && !connecting && !errorText;

  let buttonLabel: string;
  let buttonKind: 'primary' | 'quiet' = 'primary';
  let buttonAction = onPress;
  if (connecting) {
    buttonLabel = t('scanCard.connecting');
  } else if (hasTarget && onConnect) {
    buttonLabel = t('scanCard.connectTo', { name: selected!.name });
    buttonAction = onConnect;
  } else if (scanning) {
    buttonLabel = t('scanCard.stopSearching');
    buttonKind = 'quiet';
  } else {
    buttonLabel = state === 'idle' ? t('scanCard.search') : t('scanCard.searchAgain');
  }

  return (
    <View>
      <ConnectRadar
        scanning={scanning}
        devices={devices}
        scale={scale}
        onDiscPress={scanning || connecting || isTV ? undefined : onPress}
        discLabel={t('scanCard.searchAgain')}
      />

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
              <Text onPress={onRetry} style={styles.link}>
                {'  '}
                {t('scanCard.tryAgain')}
              </Text>
            )}
          </CrossfadeText>
        </View>
      </View>

      <View style={styles.buttonWrap}>
        {hasTarget && !!onConnect && (
          // The slot stays reserved once there is a target, so the Connect button never changes width between states.
          <View style={[styles.secondary, { opacity: showSearchAgain ? 1 : 0 }]} pointerEvents={showSearchAgain ? 'auto' : 'none'}>
            <PillButton label={t('scanCard.searchAgain')} onPress={onPress} kind="quiet" />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <PillButton
            label={buttonLabel}
            onPress={buttonAction}
            kind={buttonKind}
            disabled={connecting}
            hasTVPreferredFocus={hasTVPreferredFocus}
          />
        </View>
      </View>

      {!!actions && <View style={styles.actions}>{actions}</View>}

      {/* The list slot is always present and always one row tall, so the first result drops in without a jump. */}
      <View style={styles.panel}>
        <ListPlaceholder visible={items.length === 0} scanning={scanning} minHeight={styles.row.minHeight as number} label={t('scanCard.placeholder')} />
        {items.map((item, index) => (
          <View key={item.key} style={index > 0 ? styles.divider : undefined}>
            <RevealRow animate={isNew(item.key)}>{item.row}</RevealRow>
          </View>
        ))}
      </View>
    </View>
  );
};

const createStyles = (scale: number) => {
  const px = (value: number) => Math.round(value * scale);
  return StyleSheet.create({
    textBlock: { height: px(92), alignItems: 'center', paddingHorizontal: px(12), marginTop: px(4) },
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
    link: { fontWeight: '700', color: tokens.color.ink },
    // Wide enough for "Connect to <name>" so the button never changes size between states.
    buttonWrap: { alignSelf: 'center', marginTop: px(10), width: px(320), flexDirection: 'row', gap: px(10) },
    secondary: { width: px(130) },
    actions: { marginTop: px(16) },
    panel: {
      marginTop: px(16),
      minHeight: px(72) + 2,
      borderRadius: Math.round(tokens.radius.card * scale),
      backgroundColor: 'rgba(255,255,255,0.035)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',
      overflow: 'hidden',
    },
    row: { minHeight: px(72) },
    divider: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)' },
  });
};

export default ConnectHero;
