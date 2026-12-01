import { CaretDown, Check } from 'phosphor-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { configService } from '../config/AppConfig';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { motion, useReducedMotion } from '../theme/motion';
import { getDeviceType } from '../utils/navigationUtils';
import PressScale from './PressScale';
import TVFocusable from './TVFocusable';

const isTabletWidth = () => {
  const { width, height } = Dimensions.get('window');
  return Math.min(width, height) > 600;
};

interface ShowSwitcherProps {
  currentTitle: string;
  currentShowId: string;
  connectionHost: string;
  showPorts?: {
    remote: number;
    stage: number;
    control: number;
    output: number;
    api: number;
  };
  onShowSelect: (show: ShowOption) => void;
}

const gelFor = (id: string, fallback: string) =>
  (tokens.color.gel as Record<string, string>)[id] || fallback;

const ShowSwitcher: React.FC<ShowSwitcherProps> = ({ currentTitle, currentShowId, showPorts, onShowSelect }) => {
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isTablet, setIsTablet] = useState(isTabletWidth);
  const [mounted, setMounted] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const reduced = useReducedMotion();
  const isTV = getDeviceType().isTV;
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const indicator = useRef(new Animated.Value(0)).current;
  const indicatorReady = useRef(false);

  useEffect(() => {
    if (sheetVisible) {
      setMounted(true);
      sheetAnim.setValue(0);
      Animated.timing(sheetAnim, { toValue: 1, duration: reduced ? 0 : motion.duration.base, easing: motion.easing.out, useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(sheetAnim, { toValue: 0, duration: reduced ? 0 : motion.duration.fast, easing: motion.easing.in, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetVisible]);

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', () => setIsTablet(isTabletWidth()));
    return () => subscription?.remove();
  }, []);

  const showOptions = useMemo((): ShowOption[] => {
    const ports = showPorts || configService.getConfig().defaultShowPorts;
    return configService
      .getInterfaceConfigs()
      .map(config => ({
        id: config.id,
        title: config.title,
        description: config.description,
        port: ports[config.id as keyof typeof ports] || 0,
        icon: config.icon,
        color: config.color,
      }))
      .filter(option => option.port > 0);
  }, [showPorts]);

  const select = useCallback(
    (show: ShowOption) => {
      setSheetVisible(false);
      if (show.id !== currentShowId) onShowSelect(show);
    },
    [onShowSelect, currentShowId]
  );

  const activeIndex = Math.max(0, showOptions.findIndex(o => o.id === currentShowId));
  const segmentWidth = showOptions.length ? (trackWidth - 8 - 6 * (showOptions.length - 1)) / showOptions.length : 0;

  useEffect(() => {
    const toValue = activeIndex * (segmentWidth + 6);
    if (!indicatorReady.current || reduced) {
      indicator.setValue(toValue);
      indicatorReady.current = segmentWidth > 0;
      return;
    }
    Animated.spring(indicator, { toValue, useNativeDriver: true, ...motion.spring.settle }).start();
  }, [activeIndex, segmentWidth, reduced, indicator]);

  if (isTablet) {
    return (
      <View style={styles.segmented} onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}>
        {segmentWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.indicator, { width: segmentWidth, transform: [{ translateX: indicator }] }]}
          />
        )}
        {showOptions.map(show => {
          const active = show.id === currentShowId;
          const segmentContent = (
              <>
                <View style={[styles.gelBar, { backgroundColor: gelFor(show.id, show.color), opacity: active ? 1 : 0.4 }]} />
                <Text
                  style={[styles.segmentText, active && styles.segmentTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {show.title}
                </Text>
              </>
          );
          return isTV ? (
            <TVFocusable key={show.id} onPress={() => select(show)} focusRadius={tokens.radius.pill} style={styles.segmentWrap}>
              <Pressable onPress={() => select(show)} style={styles.segment} accessibilityRole="button" accessibilityState={{ selected: active }}>
                {segmentContent}
              </Pressable>
            </TVFocusable>
          ) : (
            <PressScale key={show.id} onPress={() => select(show)} style={[styles.segment, styles.segmentWrap]} accessibilityRole="button" accessibilityState={{ selected: active }}>
              {segmentContent}
            </PressScale>
          );
        })}
      </View>
    );
  }

  const pillContent = (
    <>
      <Text style={styles.pillText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {currentTitle}
      </Text>
      <CaretDown size={14} weight="bold" color={tokens.color.inkDim} />
    </>
  );

  return (
    <View style={styles.pillSlot}>
      {isTV ? (
        <TVFocusable onPress={() => setSheetVisible(true)} focusRadius={tokens.radius.pill} style={styles.pillWrap}>
          <Pressable onPress={() => setSheetVisible(true)} style={styles.pill} accessibilityRole="button">
            {pillContent}
          </Pressable>
        </TVFocusable>
      ) : (
        <PressScale onPress={() => setSheetVisible(true)} style={[styles.pill, styles.pillWrap]} accessibilityRole="button">
          {pillContent}
        </PressScale>
      )}

      <Modal transparent animationType="none" visible={mounted} onRequestClose={() => setSheetVisible(false)}>
        <Animated.View style={[styles.backdrop, { opacity: sheetAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetVisible(false)} accessibilityLabel="Close" />
          <Animated.View
            style={[
              styles.sheet,
              { transform: [{ translateY: sheetAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
            ]}
          >
            <Text style={styles.sheetTitle}>Switch interface</Text>
            <ScrollView>
              {showOptions.map(show => {
                const active = show.id === currentShowId;
                const rowContent = (
                  <>
                    <View style={[styles.gelBarTall, { backgroundColor: gelFor(show.id, show.color) }]} />
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{show.title}</Text>
                      {!!show.description && <Text style={styles.rowDesc}>{show.description}</Text>}
                    </View>
                    {active && <Check size={20} weight="bold" color={tokens.color.ink} />}
                  </>
                );
                return isTV ? (
                  <TVFocusable key={show.id} onPress={() => select(show)} focusRadius={tokens.radius.card}>
                    <Pressable onPress={() => select(show)} style={[styles.row, active && styles.rowActive]}>{rowContent}</Pressable>
                  </TVFocusable>
                ) : (
                  <PressScale key={show.id} onPress={() => select(show)} style={[styles.row, active && styles.rowActive]}>
                    {rowContent}
                  </PressScale>
                );
              })}
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  pillSlot: { flex: 1, minWidth: 0, flexDirection: 'row' },
  pillWrap: { flexShrink: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
  },
  pillText: { flexShrink: 1, fontSize: 15, fontWeight: '800', color: tokens.color.ink },
  segmented: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface,
  },
  segmentWrap: { flex: 1 },
  indicator: {
    position: 'absolute',
    top: 4,
    left: 4,
    height: 36,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
  },
  segment: {
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: tokens.radius.pill,
  },
  segmentText: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: tokens.color.inkDim },
  segmentTextActive: { color: tokens.color.ink, fontWeight: '800' },
  gelBar: { width: 4, height: 16, borderRadius: 2 },
  gelBarTall: { width: 4, height: 28, borderRadius: 2 },
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(5,2,13,0.7)' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '85%',
    padding: 16,
    paddingBottom: 24,
    borderTopLeftRadius: tokens.radius.panel,
    borderTopRightRadius: tokens.radius.panel,
    backgroundColor: tokens.color.surface,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: tokens.color.ink, paddingHorizontal: 8, paddingBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: tokens.radius.card,
  },
  rowActive: { backgroundColor: tokens.color.surface2 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '800', color: tokens.color.ink },
  rowDesc: { fontSize: 13, color: tokens.color.inkDim, marginTop: 2 },
});

export default ShowSwitcher;
