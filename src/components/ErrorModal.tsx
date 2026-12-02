import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableWithoutFeedback } from 'react-native';
import { WarningCircle, type Icon } from 'phosphor-react-native';
import { tokens } from '../theme/tokens';
import { DialogCard } from './ConfirmationModal';
import PillButton from './PillButton';

interface ErrorModalProps {
  visible: boolean;
  title: string;
  message: string;
  buttonText?: string;
  onClose: () => void;
  icon?: Icon;
}

const ErrorModal: React.FC<ErrorModalProps> = ({
  visible,
  title,
  message,
  buttonText = 'OK',
  onClose,
  icon: IconComponent = WarningCircle,
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <DialogCard>
              <View style={styles.header}>
                <IconComponent size={26} weight="bold" color={tokens.color.danger} style={{ marginRight: 12 }} />
                <Text style={styles.title} accessibilityRole="header">{title}</Text>
              </View>
              <Text style={styles.message}>{message}</Text>
              <PillButton label={buttonText} onPress={onClose} kind="primary" />
            </DialogCard>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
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
});

export default ErrorModal;
