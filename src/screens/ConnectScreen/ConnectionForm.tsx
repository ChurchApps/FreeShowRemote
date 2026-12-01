import { Ionicons } from '@expo/vector-icons'
import React, { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Animated, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import FocusableTextInput from '../../components/FocusableTextInput'
import TVFocusable from '../../components/TVFocusable'
import { configService } from '../../config/AppConfig'
import { useConnection } from '../../contexts'
import { ErrorLogger } from '../../services/ErrorLogger'
import { ValidationService } from '../../services/InputValidationService'
import { tokens } from '../../theme/tokens'
import { getDeviceType } from "../../utils/navigationUtils"

interface ConnectionFormProps {
  host: string;
  setHost: (host: string) => void;
  remotePort: string;
  setRemotePort: (port: string) => void;
  stagePort: string;
  setStagePort: (port: string) => void;
  controlPort: string;
  setControlPort: (port: string) => void;
  outputPort: string;
  setOutputPort: (port: string) => void;
  apiPort: string;
  setApiPort: (port: string) => void;
  showAdvanced: boolean;
  setShowAdvanced: (show: boolean) => void;
  isConnected: boolean;
  isConnecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onCancelConnection: () => void;
  onShowQRScanner: () => void;
  onShowShareQR: () => void;
  navigation: any;
  scale?: number;
}

const ConnectionForm: React.FC<ConnectionFormProps> = ({
  host,
  setHost,
  remotePort,
  setRemotePort,
  stagePort,
  setStagePort,
  controlPort,
  setControlPort,
  outputPort,
  setOutputPort,
  apiPort,
  setApiPort,
  showAdvanced,
  setShowAdvanced,
  isConnected,
  isConnecting,
  onConnect,
  onDisconnect,
  onCancelConnection,
  onShowQRScanner,
  onShowShareQR,
  navigation: _navigation,
  scale = 1,
}) => {
  const { t } = useTranslation();
  const connection = useConnection();
  const { updateShowPorts } = connection.actions;
  const defaultPorts = configService.getDefaultShowPorts();
  const isTV = getDeviceType().isTV
  const px = (value: number) => Math.round(value * scale)

  const getShowPorts = useCallback(() => ({
    remote: remotePort.trim() === '' ? 0 : (parseInt(remotePort) || 0),
    stage: stagePort.trim() === '' ? 0 : (parseInt(stagePort) || 0),
    control: controlPort.trim() === '' ? 0 : (parseInt(controlPort) || 0),
    output: outputPort.trim() === '' ? 0 : (parseInt(outputPort) || 0),
    api: apiPort.trim() === '' ? 0 : (parseInt(apiPort) || 0),
  }), [remotePort, stagePort, controlPort, outputPort, apiPort]);

  // Update show ports from form fields only when not connected (during connection setup)
  // When connected, ShowSelector controls interface states
  const prevPortsRef = useRef<string>('');

  useEffect(() => {
    if (!isConnected) {
      const currentPortsKey = `${remotePort}-${stagePort}-${controlPort}-${outputPort}-${apiPort}`;
      if (currentPortsKey !== prevPortsRef.current) {
        updateShowPorts(getShowPorts()).catch(error => {
          ErrorLogger.error('Failed to update show ports in ConnectionForm', 'ConnectionForm', error);
        });
        prevPortsRef.current = currentPortsKey;
      }
    }
  }, [isConnected, remotePort, stagePort, controlPort, outputPort, apiPort, updateShowPorts, getShowPorts]);

  const spinAnimRef = useRef(new Animated.Value(0));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  const spinInterpolation = spinAnimRef.current.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  useEffect(() => {
    if (isConnecting) {
      spinAnimRef.current.setValue(0);
      animRef.current = Animated.loop(
        Animated.timing(spinAnimRef.current, {
          toValue: 1,
          duration: 800,
          easing: undefined as any,
          useNativeDriver: true,
        })
      );
      animRef.current.start();
    } else {
      if (animRef.current) {
        animRef.current.stop();
        animRef.current = null;
      }
      spinAnimRef.current.stopAnimation(() => {
        spinAnimRef.current.setValue(0);
      });
    }
    return () => {
      if (animRef.current) {
        animRef.current.stop();
        animRef.current = null;
      }
    };
  }, [isConnecting]);

  const handleConnect = async () => {
    try {
      const hostValidation = ValidationService.validateHost(host.trim());
      if (!hostValidation.isValid) {
        // Parent handles error display
        throw new Error(hostValidation.error || 'Please enter a valid host address');
      }

      // Blank ports treated as disabled (port = 0)
      const portsToValidate = {
        remote: remotePort,
        stage: stagePort,
        control: controlPort,
        output: outputPort,
        api: apiPort,
      };

      const validatedPorts: any = {};
      for (const [portName, portValue] of Object.entries(portsToValidate)) {
        if (portValue.trim() === '') {
          validatedPorts[portName] = 0;
        } else {
          const portValidation = ValidationService.validatePort(portValue);
          if (!portValidation.isValid) {
            throw new Error(`${portName.charAt(0).toUpperCase() + portName.slice(1)} port: ${portValidation.error}`);
          }
          validatedPorts[portName] = portValidation.sanitizedValue;
        }
      }

      const showPortsValidation = ValidationService.validateShowPorts(validatedPorts);
      if (!showPortsValidation.isValid) {
        throw new Error(showPortsValidation.error || 'Invalid port configuration');
      }

      onConnect();
    } catch (error) {
      ErrorLogger.error('Manual connection failed', 'ConnectionForm', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  };

  const handleRestoreDefaults = () => {
    setRemotePort(String(defaultPorts.remote));
    setStagePort(String(defaultPorts.stage));
    setControlPort(String(defaultPorts.control));
    setOutputPort(String(defaultPorts.output));
    setApiPort(String(defaultPorts.api));
  };

  const handleClearPort = (portType: 'remote' | 'stage' | 'control' | 'output' | 'api') => {
    switch (portType) {
      case 'remote':
        setRemotePort('');
        break;
      case 'stage':
        setStagePort('');
        break;
      case 'control':
        setControlPort('');
        break;
      case 'output':
        setOutputPort('');
        break;
      case 'api':
        setApiPort('');
        break;
    }
  };

  return (
    <View style={[styles.mainCard, { padding: px(20), borderRadius: Math.round(tokens.radius.card * scale), marginBottom: px(16) }]}>
      <Text style={[styles.cardTitle, { fontSize: px(18), marginBottom: px(16) }]}>
        {isConnected ? t('connectScreen.connectionDetails') : t('connectScreen.manualConnection')}
      </Text>

      <View style={styles.inputContainer}>
        <Text style={[styles.inputLabel, { fontSize: px(13), marginBottom: px(8) }]}>{t('connectScreen.serverAddress')}</Text>
        <View style={styles.inputRow}>
          <FocusableTextInput
            style={[styles.textInput, { height: px(46), fontSize: px(15), borderRadius: px(14), paddingHorizontal: px(14) }]}
            value={host}
            onChangeText={setHost}
            placeholder={configService.getNetworkConfig().hostPlaceholder}
            placeholderTextColor={tokens.color.inkFaint}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isConnected}
            accessibilityLabel="Server address input"
            accessibilityHint="Enter the IP address or hostname of the FreeShow server"
            keyboardType="default"
          />
          {!isConnected && !isTV && (
            <TouchableOpacity
              style={styles.inputAction}
              onPress={onShowQRScanner}
              accessibilityRole="button"
              accessibilityLabel="Scan QR code"
              accessibilityHint="Open camera to scan a QR code for connection details"
            >
              <Ionicons name="qr-code-outline" size={px(22)} color={tokens.color.accent} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <TVFocusable onPress={() => setShowAdvanced(!showAdvanced)}>
        <TouchableOpacity
          style={styles.advancedToggle}
          onPress={() => setShowAdvanced(!showAdvanced)}
          accessibilityRole="button"
          accessibilityLabel={showAdvanced ? "Hide interface ports" : "Show interface ports"}
          accessibilityHint="Toggle display of advanced port configuration options"
        >
          <Text style={[styles.advancedText, { fontSize: px(15) }]}>{t('connectScreen.interfacePorts')}</Text>
          <Ionicons
            name={showAdvanced ? "chevron-up" : "chevron-down"}
            size={px(20)}
            color={tokens.color.inkFaint}
          />
        </TouchableOpacity>
      </TVFocusable>

      {showAdvanced && (
        <View style={styles.advancedSection}>
          <View style={styles.portGrid}>
            <View style={styles.portItem}>
              <Text style={[styles.portLabel, { fontSize: px(12), marginBottom: px(6) }]}>{t('ports.remote')}</Text>
              <View style={styles.portInputContainer}>
                <FocusableTextInput
                  style={[styles.portInput, { height: px(46), fontSize: px(15), borderRadius: px(14), paddingHorizontal: px(14) }]}
                  value={remotePort}
                  onChangeText={setRemotePort}
                  placeholder=""
                  placeholderTextColor={tokens.color.inkFaint}
                  keyboardType="numeric"
                  maxLength={5}
                  editable={!isConnected}
                />
                {remotePort !== '' && !isConnected && (
                  <TVFocusable onPress={() => handleClearPort("remote")}>
                    <TouchableOpacity
                      style={styles.clearPortButton}
                      onPress={() => handleClearPort('remote')}
                    >
                      <Ionicons name="close" size={16} color={tokens.color.inkFaint} />
                    </TouchableOpacity>
                  </TVFocusable>
                )}
              </View>
            </View>

            <View style={styles.portItem}>
              <Text style={[styles.portLabel, { fontSize: px(12), marginBottom: px(6) }]}>{t('ports.stage')}</Text>
              <View style={styles.portInputContainer}>
                <FocusableTextInput
                  style={[styles.portInput, { height: px(46), fontSize: px(15), borderRadius: px(14), paddingHorizontal: px(14) }]}
                  value={stagePort}
                  onChangeText={setStagePort}
                  placeholder=""
                  placeholderTextColor={tokens.color.inkFaint}
                  keyboardType="numeric"
                  maxLength={5}
                  editable={!isConnected}
                />
                {stagePort !== '' && !isConnected && (
                  <TouchableOpacity
                    style={styles.clearPortButton}
                    onPress={() => handleClearPort('stage')}
                  >
                    <Ionicons name="close" size={16} color={tokens.color.inkFaint} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.portItem}>
              <Text style={[styles.portLabel, { fontSize: px(12), marginBottom: px(6) }]}>{t('ports.control')}</Text>
              <View style={styles.portInputContainer}>
                <TextInput
                  style={[styles.portInput, { height: px(46), fontSize: px(15), borderRadius: px(14), paddingHorizontal: px(14) }]}
                  value={controlPort}
                  onChangeText={setControlPort}
                  placeholder=""
                  placeholderTextColor={tokens.color.inkFaint}
                  keyboardType="numeric"
                  maxLength={5}
                  editable={!isConnected}
                />
                {controlPort !== '' && !isConnected && (
                  <TouchableOpacity
                    style={styles.clearPortButton}
                    onPress={() => handleClearPort('control')}
                  >
                    <Ionicons name="close" size={16} color={tokens.color.inkFaint} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.portItem}>
              <Text style={[styles.portLabel, { fontSize: px(12), marginBottom: px(6) }]}>{t('ports.output')}</Text>
              <View style={styles.portInputContainer}>
                <TextInput
                  style={[styles.portInput, { height: px(46), fontSize: px(15), borderRadius: px(14), paddingHorizontal: px(14) }]}
                  value={outputPort}
                  onChangeText={setOutputPort}
                  placeholder=""
                  placeholderTextColor={tokens.color.inkFaint}
                  keyboardType="numeric"
                  maxLength={5}
                  editable={!isConnected}
                />
                {outputPort !== '' && !isConnected && (
                  <TouchableOpacity
                    style={styles.clearPortButton}
                    onPress={() => handleClearPort('output')}
                  >
                    <Ionicons name="close" size={16} color={tokens.color.inkFaint} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.portItem}>
              <Text style={[styles.portLabel, { fontSize: px(12), marginBottom: px(6) }]}>{t('ports.api')}</Text>
              <View style={styles.portInputContainer}>
                <TextInput
                  style={[styles.portInput, { height: px(46), fontSize: px(15), borderRadius: px(14), paddingHorizontal: px(14) }]}
                  value={apiPort}
                  onChangeText={setApiPort}
                  placeholder=""
                  placeholderTextColor={tokens.color.inkFaint}
                  keyboardType="numeric"
                  maxLength={5}
                  editable={!isConnected}
                />
                {apiPort !== '' && !isConnected && (
                  <TouchableOpacity
                    style={styles.clearPortButton}
                    onPress={() => handleClearPort('api')}
                  >
                    <Ionicons name="close" size={16} color={tokens.color.inkFaint} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>

          <View style={styles.portHelpContainer}>
            <Text style={[styles.portHelpText, { fontSize: px(13), lineHeight: px(18) }]}>
              <Ionicons name="information-circle-outline" size={px(14)} color={tokens.color.inkFaint} />
              {' '}{t('connectScreen.portHelpText')}
            </Text>
          </View>

          {!isConnected && (
            <TVFocusable onPress={handleRestoreDefaults}>
              <TouchableOpacity
                style={styles.restoreDefaultsButton}
                onPress={handleRestoreDefaults}
              >
                <Ionicons name="refresh" size={px(16)} color={tokens.color.inkFaint} />
                <Text style={[styles.restoreDefaultsText, { fontSize: px(13) }]}>{t('connectScreen.restoreDefaults')}</Text>
              </TouchableOpacity>
            </TVFocusable>
          )}
        </View>
      )}

      <View style={styles.actionContainer}>
        {isConnected ? (
          <View style={styles.connectedActions}>
            <TouchableOpacity
              style={styles.secondaryActionButton}
              onPress={onShowShareQR}
              accessibilityRole="button"
              accessibilityLabel="Share connection QR code"
              accessibilityHint="Generate and display a QR code for sharing this connection"
            >
              <View style={styles.secondaryButtonContent}>
                <Ionicons name="share-outline" size={px(20)} color={tokens.color.accent} />
                <Text style={[styles.secondaryButtonText, { fontSize: px(15) }]}>{t('common.share')}</Text>
              </View>
            </TouchableOpacity>

            <TVFocusable onPress={onDisconnect}>
              <TouchableOpacity
                style={styles.secondaryActionButton}
                onPress={onDisconnect}
                accessibilityRole="button"
                accessibilityLabel="Disconnect from server"
                accessibilityHint="End the current connection to the FreeShow server"
              >
                <View style={styles.secondaryButtonContent}>
                  <Ionicons name="log-out-outline" size={px(20)} color={tokens.color.danger} />
                  <Text style={[styles.secondaryButtonText, styles.dangerText, { fontSize: px(15) }]}>
                    {t('common.disconnect')}
                  </Text>
                </View>
              </TouchableOpacity>
            </TVFocusable>
          </View>
        ) : (
          isConnecting ? (
            <TVFocusable onPress={onCancelConnection}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={onCancelConnection}
                accessibilityRole="button"
                accessibilityLabel="Cancel connection attempt"
                accessibilityHint="Stop the current connection attempt"
              >
                <View style={styles.buttonContent}>
                  <Animated.View style={[styles.spinner, { width: px(18), height: px(18), borderRadius: px(9) }, { transform: [{ rotate: spinInterpolation }] }]} />
                  <Text style={[styles.buttonText, { fontSize: px(15) }]}>{t('connectScreen.connectingToInterface')}</Text>
                </View>
              </TouchableOpacity>
            </TVFocusable>
          ) : (
            <TVFocusable onPress={handleConnect}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleConnect}
                accessibilityRole="button"
                accessibilityLabel="Connect to FreeShow server"
                accessibilityHint="Attempt to connect to the FreeShow server with the entered details"
              >
                <View style={styles.buttonContent}>
                  <Ionicons name="wifi" size={px(20)} color="#ffffff" />
                  <Text style={[styles.buttonText, { fontSize: px(15) }]}>{t('common.connect')}</Text>
                </View>
              </TouchableOpacity>
            </TVFocusable>
          )
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mainCard: {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.card,
    padding: 20,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    color: tokens.color.inkDim,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    height: 46,
    backgroundColor: tokens.color.surface2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: tokens.color.line,
    paddingHorizontal: 14,
    fontSize: 15,
    color: tokens.color.ink,
  },
  inputAction: {
    padding: 10,
    marginLeft: 8,
  },
  advancedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    marginBottom: 6,
  },
  advancedText: {
    fontSize: 15,
    fontWeight: '600',
    color: tokens.color.inkDim,
  },
  advancedSection: {
    marginTop: 6,
  },
  portGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  portItem: {
    flex: 1,
    minWidth: '45%',
  },
  portLabel: {
    fontSize: 12,
    color: tokens.color.inkDim,
    marginBottom: 6,
  },
  portInputContainer: {
    position: 'relative',
  },
  portInput: {
    height: 46,
    backgroundColor: tokens.color.surface2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: tokens.color.line,
    paddingHorizontal: 14,
    fontSize: 15,
    color: tokens.color.ink,
    textAlign: 'center',
  },
  clearPortButton: {
    position: 'absolute',
    right: 8,
    top: 12,
    padding: 2,
  },
  restoreDefaultsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: tokens.color.surface2,
  },
  restoreDefaultsText: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.color.inkDim,
    marginLeft: 6,
  },
  portHelpContainer: {
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 2,
  },
  portHelpText: {
    fontSize: 13,
    color: tokens.color.inkFaint,
    lineHeight: 18,
    textAlign: 'left',
  },
  actionContainer: {
    marginTop: 18,
  },
  connectedActions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    minHeight: 46,
    flex: 1,
    backgroundColor: tokens.color.surface2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    minHeight: 48,
    backgroundColor: tokens.color.accent,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  secondaryButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: tokens.color.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  dangerText: {
    color: tokens.color.danger,
  },
  spinner: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderColor: '#ffffff',
    borderTopColor: 'transparent',
    borderRadius: 9,
  },
});

export default ConnectionForm;
