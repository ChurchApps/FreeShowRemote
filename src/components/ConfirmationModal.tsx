import React from 'react';
import { Modal, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import type { Icon } from 'phosphor-react-native';
import { tokens } from '../theme/tokens';
import PillButton from './PillButton';

/** Dialog surface shared by the modals. */
export const DialogCard: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, style }) => (
  <View style={[styles.dialog, style]}>{children}</View>
);

interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmStyle?: 'default' | 'destructive';
  onConfirm: () => void;
  onCancel: () => void;
  icon?: Icon;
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
  icon: IconComponent,
}) => {
  const destructive = confirmStyle === 'destructive';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <DialogCard>
          <View style={styles.header}>
            {IconComponent && (
              <IconComponent
                size={26}
                weight="bold"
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
