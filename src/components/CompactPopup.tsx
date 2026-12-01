import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, Modal, StyleSheet, Animated, PanResponder } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Copy, GlobeSimple, MinusCircle, PlusCircle } from 'phosphor-react-native';
import PressScale from './PressScale';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';

interface CompactPopupProps {
  visible: boolean;
  show: ShowOption | null;
  connectionHost: string | null;
  onClose: () => void;
  onCopyToClipboard: (show: ShowOption) => void;
  onOpenInBrowser: (show: ShowOption) => void;
  onOpenShow: (show: ShowOption) => void;
  onEnableInterface?: (show: ShowOption) => void;
  onDisableInterface?: (show: ShowOption) => void;
}

const CompactPopup: React.FC<CompactPopupProps> = ({
  visible,
  show,
  connectionHost,
  onClose,
  onCopyToClipboard,
  onOpenInBrowser,
  onOpenShow,
  onEnableInterface,
  onDisableInterface,
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const slideAnim = React.useRef(new Animated.Value(0)).current;

  const isDisabled = show && (!show.port || show.port === 0);

  React.useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 65,
        friction: 8,
      }).start();
    } else {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 8,
      }).start();
    }
  }, [visible, slideAnim]);

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return Math.abs(gestureState.dy) > Math.abs(gestureState.dx) && Math.abs(gestureState.dy) > 10;
      },
      onPanResponderGrant: () => {
      },
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.dy > 0) {
          const newPosition = Math.max(0, 1 - gestureState.dy / 150);
          slideAnim.setValue(newPosition);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dy > 80) {
          onClose();
        } else {
          Animated.spring(slideAnim, {
            toValue: 1,
            useNativeDriver: true,
            tension: 65,
            friction: 8,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(slideAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 65,
          friction: 8,
        }).start();
      },
    })
  );
  
  const modalTranslateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [400, 0],
  });

  const openShow = () => {
    if (show) {
      onOpenShow(show);
      onClose();
    }
  };

  const actionRow = (label: string, Icon: typeof PlusCircle, onPress: () => void) => (
    <PressScale
      style={styles.actionRow}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Icon size={26} color={tokens.color.ink} weight="bold" />
      <View style={styles.actionText}>
        <Text style={styles.actionLabel}>{label}</Text>
        <Text style={styles.actionHint}>{t('compactPopup.port')}</Text>
      </View>
    </PressScale>
  );

  return (
    <Modal visible={visible} animationType="none" onRequestClose={onClose} transparent>
      <SafeAreaView style={styles.backdrop} edges={['bottom']}>
        <Animated.View style={[styles.backdropTouchable, { opacity: slideAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            { transform: [{ translateY: modalTranslateY }], paddingBottom: Math.max(24, insets.bottom + 16) },
          ]}
          {...panResponder.current.panHandlers}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            {isDisabled ? (
              <View style={styles.titleBox}>
                <Text style={styles.title}>{show?.title || 'Interface'}</Text>
                <Text style={styles.subtitle}>{show?.description || 'No description'}</Text>
                <Text style={styles.disabledText}>{t('compactPopup.interfaceDisabled')}</Text>
              </View>
            ) : (
              <PressScale
                style={styles.titleBox}
                          accessibilityRole="button"
                accessibilityLabel="Open interface"
                onPress={openShow}
              >
                <Text style={styles.title}>{show?.title || 'Interface'}</Text>
                {!!show?.port && (
                  <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {connectionHost}:{show.port}
                  </Text>
                )}
              </PressScale>
            )}
            {!isDisabled && !!show?.port && (
              <View style={styles.headerActions}>
                <PressScale
                  style={styles.iconButton}
                  onPress={() => show && onCopyToClipboard(show)}
                  accessibilityRole="button"
                  accessibilityLabel="Copy URL to clipboard"
                            >
                  <Copy size={20} color={tokens.color.ink} weight="bold" />
                </PressScale>
                <PressScale
                  style={styles.iconButton}
                  onPress={() => show && onOpenInBrowser(show)}
                  accessibilityRole="button"
                  accessibilityLabel="Open in browser"
                            >
                  <GlobeSimple size={20} color={tokens.color.ink} weight="bold" />
                </PressScale>
              </View>
            )}
          </View>

          {isDisabled
            ? actionRow(t('compactPopup.enableInterface'), PlusCircle, () => {
                if (show && onEnableInterface) {
                  onClose();
                  onEnableInterface(show);
                }
              })
            : onDisableInterface &&
              actionRow(t('compactPopup.disableInterface'), MinusCircle, () => {
                if (show) {
                  onClose();
                  onDisableInterface(show);
                }
              })}
        </Animated.View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  backdropTouchable: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    backgroundColor: tokens.color.surface2,
    borderTopLeftRadius: tokens.radius.panel,
    borderTopRightRadius: tokens.radius.panel,
    paddingHorizontal: 24,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: tokens.color.line,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  titleBox: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: tokens.color.ink,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: tokens.color.inkDim,
    marginTop: 2,
  },
  disabledText: {
    fontSize: 14,
    fontWeight: '700',
    color: tokens.color.inkFaint,
    marginTop: 4,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.color.surface,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingHorizontal: 20,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface,
  },
  actionText: {
    flex: 1,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.color.ink,
  },
  actionHint: {
    fontSize: 14,
    color: tokens.color.inkDim,
  },
});

export default CompactPopup;
