import { Icon, WarningCircle, WifiSlash } from 'phosphor-react-native';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, LayoutAnimation, Text, View } from 'react-native';
import { motion, useReducedMotion } from '../../theme/motion';
import { tokens } from '../../theme/tokens';
import { getDeviceType } from '../../utils/navigationUtils';
import FadeIn from '../FadeIn';
import PillButton from '../PillButton';
import StateView from '../StateView';
import TVFocusable from '../TVFocusable';
import WifiGlyph from '../WifiGlyph';

export type ScanCardState = 'idle' | 'scanning' | 'done' | 'empty' | 'unavailable';

interface ScanCardProps {
  state: ScanCardState;
  count?: number;
  onPress: () => void;
  /** Quiet secondary action in the empty state. */
  /** Calm error line shown above the footer, with a Try again action. */
  errorText?: string | null;
  onRetry?: () => void;
  /** Layout scale; TV uses ~1.5 so text reads at ten feet. */
  scale?: number;
  hasTVPreferredFocus?: boolean;
  /** Found computers, rendered inside the card below the header. */
  children?: React.ReactNode;
}

/** Title and subtitle that cross-fade when their text changes. */
const SwapText: React.FC<{ title: string; subtitle: string; px: (value: number) => number }> = ({
  title,
  subtitle,
  px,
}) => {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const [shown, setShown] = useState({ title, subtitle });

  useEffect(() => {
    if (shown.title === title && shown.subtitle === subtitle) return;
    if (reduced) {
      setShown({ title, subtitle });
      return;
    }
    Animated.timing(opacity, {
      toValue: 0,
      duration: motion.duration.press,
      easing: motion.easing.in,
      useNativeDriver: true,
    }).start(() => {
      setShown({ title, subtitle });
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.duration.base,
        easing: motion.easing.out,
        useNativeDriver: true,
      }).start();
    });
  }, [title, subtitle, reduced, opacity, shown]);

  return (
    <Animated.View style={{ opacity }}>
      <Text style={{ fontSize: px(18), fontWeight: 'bold', color: tokens.color.ink }}>{shown.title}</Text>
      <Text style={{ fontSize: px(14), color: tokens.color.inkDim, marginTop: 3 }}>{shown.subtitle}</Text>
    </Animated.View>
  );
};

const ScanCard: React.FC<ScanCardProps> = ({
  state,
  count = 0,
  onPress,
  errorText,
  onRetry,
  scale = 1,
  hasTVPreferredFocus = false,
  children,
}) => {
  const { t } = useTranslation();
  const isTV = getDeviceType().isTV;
  const reduced = useReducedMotion();
  const px = (value: number) => Math.round(value * scale);
  const rings = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  const isScanning = state === 'scanning';
  const rows = React.Children.toArray(children);
  const hasRows = rows.length > 0;
  const showState = state === 'empty' || state === 'unavailable';

  // Ease the card height when rows or states appear instead of jumping.
  useLayoutEffect(() => {
    if (reduced) return;
    LayoutAnimation.configureNext({
      duration: motion.duration.base,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
    });
  }, [rows.length, state, !!errorText, reduced]);

  useEffect(() => {
    if (!isScanning || reduced) {
      rings.forEach(ring => ring.setValue(0));
      return;
    }

    const loops: Animated.CompositeAnimation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    rings.forEach((ring, index) => {
      ring.setValue(0);
      const loop = Animated.loop(
        Animated.timing(ring, {
          toValue: 1,
          duration: 2400,
          easing: motion.easing.out,
          useNativeDriver: true,
        })
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), index * 800));
    });

    return () => {
      timers.forEach(timer => clearTimeout(timer));
      loops.forEach(loop => loop.stop());
      rings.forEach(ring => ring.setValue(0));
    };
  }, [isScanning, reduced, rings]);

  const title = (() => {
    if (state === 'scanning') return t('scanCard.searchingTitle');
    if (state === 'done') {
      return count === 1 ? t('scanCard.foundOne', { count }) : t('scanCard.foundMany', { count });
    }
    return t('scanCard.idleTitle');
  })();

  const subtitle = (() => {
    if (state === 'scanning') return t('scanCard.searchingSubtitle');
    if (state === 'done') return t('scanCard.foundSubtitle');
    return t('scanCard.idleSubtitle');
  })();

  const buttonLabel = (() => {
    if (state === 'scanning') return t('scanCard.stopSearching');
    if (state === 'done') return t('scanCard.searchAgain');
    return t('scanCard.search');
  })();

  const radius = Math.round(tokens.radius.panel * scale);

  if (showState) {
    const offline = state === 'unavailable';
    return (
      <View style={{ borderRadius: radius, backgroundColor: tokens.color.surface, paddingVertical: px(28), overflow: 'hidden' }}>
        <StateView
          icon={offline ? WifiSlash : (WifiGlyph as unknown as Icon)}
          title={offline ? t('scanCard.offlineTitle') : t('scanCard.noComputersTitle')}
          body={offline ? t('scanCard.offlineBody') : t('scanCard.emptyBody')}
          actionLabel={t('scanCard.searchAgain')}
          onAction={onPress}
        />
      </View>
    );
  }

  const primary = state === 'idle';
  const tvButtonStyle = {
    minHeight: px(46),
    borderRadius: tokens.radius.pill,
    backgroundColor: primary ? tokens.color.accent : tokens.color.surface2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: px(16),
  };

  const button = isTV ? (
    <TVFocusable
      onPress={onPress}
      hasTVPreferredFocus={hasTVPreferredFocus}
      focusRadius={tokens.radius.pill}
      style={tvButtonStyle}
    >
      <Text style={{ fontSize: px(15), fontWeight: 'bold', color: primary ? '#ffffff' : tokens.color.ink }}>
        {buttonLabel}
      </Text>
    </TVFocusable>
  ) : (
    <PillButton label={buttonLabel} onPress={onPress} kind={primary ? 'primary' : 'quiet'} />
  );

  return (
    <View
      style={{
        minHeight: hasRows ? undefined : px(154),
        borderRadius: radius,
        backgroundColor: tokens.color.surface,
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}
    >
      <View style={{ paddingHorizontal: px(20), paddingTop: px(18), paddingBottom: hasRows ? px(14) : 0 }}>
        <View style={{ minHeight: px(52), flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: px(48), height: px(48), alignItems: 'center', justifyContent: 'center' }}>
            {isScanning &&
              rings.map((ring, index) => (
                <Animated.View
                  key={index}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    width: px(48),
                    height: px(48),
                    borderRadius: px(24),
                    borderWidth: 1,
                    borderColor: tokens.color.accent,
                    opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
                    transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
                  }}
                />
              ))}
            <View
              style={{
                width: px(48),
                height: px(48),
                borderRadius: px(24),
                backgroundColor: tokens.color.surface2,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <WifiGlyph size={px(24)} color={tokens.color.accent} />
            </View>
          </View>

          <View style={{ flex: 1, flexShrink: 1, marginLeft: px(14) }}>
            <SwapText title={title} subtitle={subtitle} px={px} />
          </View>
        </View>
      </View>

      {hasRows && (
        <View>
          {rows.map((child, index) => (
            <FadeIn
              key={(child as React.ReactElement).key ?? index}
              index={Math.min(index, 2)}
              style={{ borderTopWidth: 1, borderTopColor: tokens.color.line }}
            >
              {child}
            </FadeIn>
          ))}
        </View>
      )}

      {!!errorText && (
        <FadeIn
          style={{
            paddingHorizontal: px(20),
            paddingVertical: px(14),
            gap: px(10),
            borderTopWidth: 1,
            borderTopColor: tokens.color.line,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: px(8) }}>
            <WarningCircle size={px(18)} color={tokens.color.danger} weight="bold" />
            <Text style={{ flex: 1, fontSize: px(14), lineHeight: px(20), color: tokens.color.inkDim }}>{errorText}</Text>
          </View>
          {!!onRetry && (
            <View style={{ alignItems: 'flex-start' }}>
              <PillButton label={t('scanCard.tryAgain')} onPress={onRetry} />
            </View>
          )}
        </FadeIn>
      )}

      <View
        style={{
          paddingHorizontal: px(20),
          paddingTop: hasRows ? px(14) : px(12),
          paddingBottom: px(18),
          borderTopWidth: hasRows ? 1 : 0,
          borderTopColor: tokens.color.line,
        }}
      >
        {button}
      </View>
    </View>
  );
};

export default ScanCard;
