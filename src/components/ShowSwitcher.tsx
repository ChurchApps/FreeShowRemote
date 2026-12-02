import { CaretDown, Check } from 'phosphor-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { configService } from '../config/AppConfig';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { getDeviceType } from '../utils/navigationUtils';
import InterfaceTile from './InterfaceTile';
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

const ShowSwitcher: React.FC<ShowSwitcherProps> = ({ currentTitle, currentShowId, showPorts, onShowSelect }) => {
  const [sheetVisible, setSheetVisible] = useState(false);
  const [anchor, setAnchor] = useState({ x: 12, y: 96, h: 36 });
  const slotRef = useRef<React.ComponentRef<typeof View>>(null);
  const openMenu = () =>
    slotRef.current?.measure((_x, _y, _w, h, pageX, pageY) => {
      setAnchor({ x: pageX, y: pageY, h });
      setSheetVisible(true);
    });
  const [isTablet, setIsTablet] = useState(isTabletWidth);
  const isTV = getDeviceType().isTV;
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

  if (isTablet) {
    return (
      <View style={styles.segmented}>
        {showOptions.map(show => {
          const active = show.id === currentShowId;
          const segmentContent = (
              <>
                <InterfaceTile id={show.id} size={24} />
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
              <Pressable onPress={() => select(show)} style={[styles.segment, active && styles.segmentActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
                {segmentContent}
              </Pressable>
            </TVFocusable>
          ) : (
            <PressScale key={show.id} onPress={() => select(show)} style={[styles.segment, styles.segmentWrap, active && styles.segmentActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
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
    <View ref={slotRef} collapsable={false} style={styles.pillSlot}>
      {isTV ? (
        <TVFocusable onPress={openMenu} focusRadius={tokens.radius.pill} style={styles.pillWrap}>
          <Pressable onPress={openMenu} style={styles.pill} accessibilityRole="button">
            {pillContent}
          </Pressable>
        </TVFocusable>
      ) : (
        <PressScale onPress={openMenu} style={[styles.pill, styles.pillWrap]} accessibilityRole="button">
          {pillContent}
        </PressScale>
      )}

      <Modal transparent statusBarTranslucent animationType="none" visible={sheetVisible} onRequestClose={() => setSheetVisible(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetVisible(false)} accessibilityLabel="Close" />
          <View style={[styles.menu, { top: anchor.y + anchor.h + 6, left: anchor.x }]}>
            <ScrollView>
              {showOptions.map(show => {
                const active = show.id === currentShowId;
                const rowContent = (
                  <>
                    <InterfaceTile id={show.id} size={36} />
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {show.title}
                    </Text>
                    {/* The tick has a reserved slot, so the active row is exactly as tall and as wide as the rest. */}
                    <View style={styles.rowCheck}>{active && <Check size={20} weight="bold" color={tokens.color.ink} />}</View>
                  </>
                );
                return isTV ? (
                  <TVFocusable key={show.id} onPress={() => select(show)} focusRadius={tokens.radius.card - 6}>
                    <Pressable onPress={() => select(show)} style={[styles.row, active && styles.rowActive]}>{rowContent}</Pressable>
                  </TVFocusable>
                ) : (
                  <PressScale key={show.id} onPress={() => select(show)} style={[styles.row, active && styles.rowActive]}>
                    {rowContent}
                  </PressScale>
                );
              })}
            </ScrollView>
          </View>
        </View>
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
  segmentActive: { backgroundColor: tokens.color.surface2 },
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
  backdrop: { flex: 1, backgroundColor: 'rgba(5,2,13,0.5)' },
  menu: {
    position: 'absolute',
    width: 300,
    maxWidth: '90%',
    maxHeight: '70%',
    padding: 6,
    borderRadius: tokens.radius.card,
    backgroundColor: tokens.color.surface2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: tokens.radius.card - 6,
  },
  rowActive: { backgroundColor: tokens.color.surface },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: tokens.color.ink },
  rowCheck: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
});

export default ShowSwitcher;
