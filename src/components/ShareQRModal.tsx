import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, Dimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { tokens } from '../theme/tokens';
import { DialogCard } from './ConfirmationModal';
import PillButton from './PillButton';
import { useSettings } from '../contexts';
import { configService } from '../config/AppConfig';

interface ShareQRModalProps {
  visible: boolean;
  onClose: () => void;
  host: string;
  port?: string; // optional fallback
}

// Responsive sizing utility
const getResponsiveDimensions = () => {
  const { width, height } = Dimensions.get('window');
  const isTablet = Math.min(width, height) > 600;
  const isLandscape = width > height;
  
  // Calculate QR size based on device type and orientation
  let qrSize: number;
  let modalMaxWidth: number;
  
  if (isTablet) {
    // Tablet sizing
    qrSize = isLandscape ? Math.min(300, height * 0.4) : Math.min(280, width * 0.4);
    modalMaxWidth = isLandscape ? Math.min(500, width * 0.5) : Math.min(450, width * 0.7);
  } else {
    // Phone sizing
    qrSize = isLandscape ? Math.min(200, height * 0.5) : Math.min(250, width * 0.65);
    modalMaxWidth = isLandscape ? Math.min(400, width * 0.6) : Math.min(350, width * 0.85);
  }
  
  return {
    qrSize,
    modalMaxWidth,
    isTablet,
    isLandscape,
    screenWidth: width,
    screenHeight: height,
  };
};

const ShareQRModal: React.FC<ShareQRModalProps> = ({ visible, onClose, host, port }) => {
  const { history } = useSettings();
  
  // Memoize default ports
  const defaultPorts = useMemo(() => configService.getDefaultShowPorts(), []);
  
  // Memoize connection lookup
  const connection = useMemo(() => 
    history.find(h => h.host === host),
    [history, host]
  );

  // Memoize payload to prevent recreating on every render
  const payload = useMemo(() => ({
    type: 'freeshow-remote-connection',
    version: 1,
    host,
    nickname: connection?.nickname,
    ports: {
      remote: connection?.showPorts?.remote ?? defaultPorts.remote,
      stage: connection?.showPorts?.stage ?? defaultPorts.stage,
      control: connection?.showPorts?.control ?? defaultPorts.control,
      output: connection?.showPorts?.output ?? defaultPorts.output,
      api: connection?.showPorts?.api ?? Number(port ?? defaultPorts.api),
    },
  }), [host, port, connection?.nickname, connection?.showPorts, defaultPorts]);
  
  const [dimensions, setDimensions] = useState(getResponsiveDimensions());

  // Update dimensions when orientation changes
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', () => {
      setDimensions(getResponsiveDimensions());
    });

    return () => subscription?.remove();
  }, []);

  // Recalculate dimensions when modal becomes visible
  useEffect(() => {
    if (visible) {
      setDimensions(getResponsiveDimensions());
    }
  }, [visible]);

  const { qrSize, modalMaxWidth, isTablet } = dimensions;

  if (!host || host.trim() === '') {
    return (
      <Modal visible={visible} animationType="fade" transparent>
        <View style={styles.overlay}>
          <DialogCard style={{ maxWidth: 420 }}>
            <Text style={styles.title}>No connection available</Text>
            <PillButton label="Close" onPress={onClose} kind="primary" />
          </DialogCard>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <DialogCard style={{ maxWidth: modalMaxWidth, padding: isTablet ? 32 : 24 }}>
          <Text style={styles.title} accessibilityRole="header">Share Connection</Text>

          <View style={styles.qrContainer}>
            <QRCode value={JSON.stringify(payload)} size={qrSize} backgroundColor="white" color="black" />
          </View>

          <Text style={styles.name}>{`Sharing details of ${connection?.nickname || host}`}</Text>
          <Text style={styles.hint}>Scan to import this connection (nickname, host, and all ports)</Text>

          <PillButton label="Done" onPress={onClose} kind="primary" />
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
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginBottom: 16,
  },
  qrContainer: {
    alignSelf: 'center',
    backgroundColor: 'white',
    borderRadius: tokens.radius.card,
    padding: 16,
    marginBottom: 20,
  },
  name: {
    fontSize: 16,
    fontWeight: 'bold',
    color: tokens.color.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  hint: {
    fontSize: 14,
    lineHeight: 20,
    color: tokens.color.inkDim,
    textAlign: 'center',
    marginBottom: 24,
  },
});

export default ShareQRModal;
