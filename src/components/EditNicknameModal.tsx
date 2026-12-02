import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, Modal } from 'react-native';
import { tokens } from '../theme/tokens';
import { DialogCard } from './ConfirmationModal';
import KeyboardInset from './KeyboardInset';
import PillButton from './PillButton';
import { ConnectionHistory, settingsRepository } from '../repositories';
import { ErrorLogger } from '../services/ErrorLogger';

interface EditNicknameModalProps {
  visible: boolean;
  connection: ConnectionHistory | null;
  onClose: () => void;
  onSaved?: (nickname: string) => void;
  onError?: (error: string) => void;
}

const EditNicknameModal: React.FC<EditNicknameModalProps> = ({
  visible,
  connection,
  onClose,
  onSaved,
  onError,
}) => {
  const [nickname, setNickname] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Update nickname when connection changes
  useEffect(() => {
    if (connection) {
      setNickname(connection.nickname || connection.host);
    }
  }, [connection]);

  const handleSave = async () => {
    if (!connection || isSaving) return;

    setIsSaving(true);
    try {
      await settingsRepository.updateConnectionNickname(connection.id, nickname);
      onSaved?.(nickname);
      onClose();
    } catch (error) {
      ErrorLogger.error('Failed to update connection name', 'EditNicknameModal', error instanceof Error ? error : new Error(String(error)));
      onError?.('Failed to update connection name');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (!isSaving) {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={handleCancel}
    >
      <KeyboardInset style={styles.overlay}>
        <DialogCard>
          <Text style={styles.title} accessibilityRole="header">Edit Connection Name</Text>
          <Text style={styles.label}>Connection: {connection?.host}</Text>
          <TextInput
            style={styles.input}
            value={nickname}
            onChangeText={setNickname}
            placeholder="Enter connection name"
            placeholderTextColor={tokens.color.inkFaint}
            autoFocus={true}
            selectTextOnFocus={true}
            editable={!isSaving}
          />
          <View style={styles.buttons}>
            <PillButton row label="Cancel" onPress={handleCancel} disabled={isSaving} />
            <PillButton row label={isSaving ? 'Saving' : 'Save'} onPress={handleSave} kind="primary" disabled={isSaving} />
          </View>
        </DialogCard>
      </KeyboardInset>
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
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    color: tokens.color.inkDim,
    marginBottom: 8,
  },
  input: {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 16,
    color: tokens.color.ink,
    marginBottom: 24,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
});

export default EditNicknameModal;
