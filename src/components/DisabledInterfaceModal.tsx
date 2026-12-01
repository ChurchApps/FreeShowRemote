import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import PillButton from './PillButton';

interface DisabledInterfaceModalProps {
  visible: boolean;
  show: ShowOption | null;
  onEnable: () => void;
  onCancel: () => void;
}

const DisabledInterfaceModal: React.FC<DisabledInterfaceModalProps> = ({ visible, show, onEnable, onCancel }) => (
  <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}>
    <View style={styles.overlay}>
      <View style={styles.dialog}>
        <Text style={styles.title}>{show?.title} Disabled</Text>
        <Text style={styles.message}>This interface is currently disabled. Enable it to use this feature?</Text>
        <View style={styles.buttons}>
          <PillButton label="Cancel" onPress={onCancel} row />
          <PillButton label="Enable" onPress={onEnable} kind="primary" row />
        </View>
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '85%',
    maxWidth: 400,
    padding: 24,
    borderRadius: tokens.radius.panel,
    backgroundColor: tokens.color.surface2,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: tokens.color.ink,
    marginBottom: 8,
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

export default DisabledInterfaceModal;
