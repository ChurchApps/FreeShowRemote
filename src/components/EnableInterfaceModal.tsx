import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { configService } from '../config/AppConfig';
import PillButton from './PillButton';

interface EnableInterfaceModalProps {
  visible: boolean;
  show: ShowOption | null;
  onClose: () => void;
  onSave: (port: string) => void;
  onCancel: () => void;
}

const EnableInterfaceModal: React.FC<EnableInterfaceModalProps> = ({
  visible,
  show,
  onClose,
  onSave,
  onCancel,
}) => {
  const defaultPorts = configService.getDefaultShowPorts();

  const getDefaultPortForInterface = (interfaceId: string): string => {
    const portMap: Record<string, number> = {
      'api': defaultPorts.api,
      'remote': defaultPorts.remote,
      'stage': defaultPorts.stage,
      'control': defaultPorts.control,
      'output': defaultPorts.output,
    };
    return String(portMap[interfaceId] ?? defaultPorts.api);
  };

  const [port, setPort] = useState(() => getDefaultPortForInterface(show?.id || ''));

  // Only reset port when the show (interface) changes, not when modal visibility changes
  React.useEffect(() => {
    if (show) {
      setPort(getDefaultPortForInterface(show.id));
    }
  }, [show?.id]); // Only depend on the interface ID, not visibility or defaultPorts

  const handleSave = () => {
    onSave(port);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <Text style={styles.title}>Enable {show?.title}</Text>
          <Text style={styles.subtitle}>Enter port number to enable this interface</Text>

          <Text style={styles.label}>Port Number</Text>
          <TextInput
            style={styles.input}
            value={port}
            onChangeText={setPort}
            placeholder="Enter port number"
            placeholderTextColor={tokens.color.inkFaint}
            keyboardType="numeric"
            maxLength={5}
            autoFocus
          />

          <View style={styles.actions}>
            <PillButton label="Cancel" onPress={onCancel} row />
            <PillButton label="Save" onPress={handleSave} kind="primary" row />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: tokens.color.surface2,
    borderTopLeftRadius: tokens.radius.panel,
    borderTopRightRadius: tokens.radius.panel,
    padding: 24,
    paddingBottom: 32,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: tokens.color.ink,
  },
  subtitle: {
    fontSize: 15,
    color: tokens.color.inkDim,
    marginTop: 4,
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: tokens.color.inkDim,
    marginBottom: 8,
  },
  input: {
    height: 52,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface,
    paddingHorizontal: 20,
    fontSize: 16,
    fontWeight: '600',
    color: tokens.color.ink,
    marginBottom: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
});

export default EnableInterfaceModal;
