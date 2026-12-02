import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, Pressable, StyleProp, StyleSheet, TVFocusGuideView, View, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { motion } from '../theme/motion';
import { tokens } from '../theme/tokens';
import { getDeviceType } from '../utils/navigationUtils';

interface SheetModalProps {
  visible: boolean;
  onClose: () => void;
  /** 'bottom' slides up from the screen edge; 'center' scales in from the middle (tablet and TV). */
  placement?: 'bottom' | 'center';
  /** Style for the sheet itself (fill, radius, padding). */
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}


/**
 * Modal with a quick, directional transition: the sheet slides up from the bottom and slides back down
 * on close while the backdrop fades. It stays mounted until the close animation has finished.
 */
const SheetModal: React.FC<SheetModalProps> = ({ visible, onClose, placement: requestedPlacement = 'bottom', style, children }) => {
  // On a TV the sheet floats in the middle at a readable width, and focus moves into it.
  const { isTV } = getDeviceType();
  const placement = isTV ? 'center' : requestedPlacement;
  const reduced = useReduceMotion();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const travel = useRef(Dimensions.get('window').height);

  useEffect(() => {
    if (visible) setMounted(true);
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduced ? 0 : visible ? motion.duration.sheetOpen : motion.duration.sheetClose,
      easing: motion.ease.drawer,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, reduced, progress]);

  if (!mounted) return null;

  const sheetMotion =
    placement === 'bottom'
      ? { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [travel.current, 0] }) }] }
      : {
          opacity: progress,
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
        };

  return (
    <Modal transparent statusBarTranslucent animationType="none" visible onRequestClose={onClose}>
      <View style={[styles.fill, placement === 'bottom' ? styles.bottom : styles.center]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View style={[style, isTV && styles.tvSheet, sheetMotion]}>
          {isTV ? <TVFocusGuideView autoFocus>{children}</TVFocusGuideView> : children}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  tvSheet: { width: '100%', maxWidth: 720, borderRadius: tokens.radius.panel },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
});

export default SheetModal;
