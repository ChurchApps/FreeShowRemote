import React, { useEffect, useRef } from 'react';
import { Animated, Modal, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { motion, useReducedMotion } from '../theme/motion';
import { tokens } from '../theme/tokens';
import PillButton from './PillButton';

/** Dialog surface shared by the modals: fades and scales 0.96 -> 1 on open. */
export const DialogCard: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, style }) => {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    Animated.timing(value, {
      toValue: 1,
      duration: motion.duration.base,
      easing: motion.easing.out,
      useNativeDriver: true,
    }).start();
  }, [reduced, value]);

  return (
    <Animated.View
      style={[
        styles.dialog,
        style,
        { opacity: value, transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
};

interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmStyle?: 'default' | 'destructive';
  onConfirm: () => void;
  onCancel: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  visible,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmStyle = 'default',
  onConfirm,
  onCancel,
  icon,
}) => {
  const destructive = confirmStyle === 'destructive';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <DialogCard>
          <View style={styles.header}>
            {icon && (
              <Ionicons
                name={icon}
                size={26}
                color={destructive ? tokens.color.danger : tokens.color.accent}
                style={{ marginRight: 12 }}
              />
            )}
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
          </View>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.buttons}>
            <PillButton row label={cancelText} onPress={onCancel} />
            <PillButton row label={confirmText} onPress={onConfirm} kind={destructive ? 'danger' : 'primary'} />
          </View>
        </DialogCard>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    backgroundColor: tokens.color.surface2,
    borderRadius: tokens.radius.panel,
    padding: 24,
    margin: 16,
    maxWidth: 420,
    width: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: tokens.color.ink,
  },
  message: {
    fontSize: 16,
    lineHeight: 22,
    color: tokens.color.inkDim,
    marginBottom: 24,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
});

export default ConfirmationModal;
