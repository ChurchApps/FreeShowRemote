import Constants from 'expo-constants';
import { Copy, Info, Keyboard, PencilSimple, QrCode, Trash } from 'phosphor-react-native';
import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Switch,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmationModal from '../components/ConfirmationModal';
import EditNicknameModal from '../components/EditNicknameModal';
import ErrorModal from '../components/ErrorModal';
import InterfaceTile from '../components/InterfaceTile';
import PillButton from '../components/PillButton';
import TVFocusable from '../components/TVFocusable';
import { useInterfaceNavigation } from '../hooks/useInterfaceNavigation';
import PressScale from '../components/PressScale';
import QRScannerModal from '../components/QRScannerModal';
import ShareQRModal from '../components/ShareQRModal';
import ActionBar from '../components/connect/ActionBar';
import ComputerRow from '../components/connect/ComputerRow';
import ConnectHero, { ScanCardState } from '../components/connect/ConnectHero';
import ServerHeader from '../components/home/ServerHeader';
import { configService } from '../config/AppConfig';
import { useConnection, useDiscovery, useDiscoveryActions, useSettings } from '../contexts';
import { useAppLaunch } from '../hooks/useAppLaunch';
import { useAutoConnectExpected } from '../hooks/useAutoConnect';
import { ConnectionHistory, settingsRepository } from '../repositories';
import { DiscoveredFreeShowInstance } from '../services/AutoDiscoveryService';
import { ErrorLogger } from '../services/ErrorLogger';
import { ValidationService } from '../services/InputValidationService';
import { interfacePingService } from '../services/InterfacePingService';
import { tokens } from '../theme/tokens';
import { createExpoGoMockServices } from '../utils/expoGoMocks';
import { getDeviceType, getWideLayout, isPhoneLayout } from '../utils/navigationUtils';
import ScreenTitle from '../components/ScreenTitle';
import ConnectionForm from './ConnectScreen/ConnectionForm';

// Computers already auto-connected to this app session, so it can never loop.
const autoConnectedThisSession = new Set<string>();

interface ConnectScreenProps {
  navigation: any;
}

/** Grouped surface card; hairline separators on touch, separate cards on TV. */
const InfoGroup: React.FC<{ children: React.ReactNode; scale: number; tv: boolean }> = ({ children, scale, tv }) => (
  <View
    style={
      tv
        ? { gap: Math.round(10 * scale) }
        : { borderRadius: Math.round(tokens.radius.card * scale), backgroundColor: tokens.color.surface, overflow: 'hidden' }
    }
  >
    {React.Children.toArray(children).map((child, index) => (
      <React.Fragment key={index}>
        {!tv && index > 0 && (
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tokens.color.line, marginHorizontal: 16 }} />
        )}
        {child}
      </React.Fragment>
    ))}
  </View>
);

const InfoRow: React.FC<{
  title: string;
  detail?: string;
  value?: string;
  valueColor?: string;
  left?: React.ReactNode;
  /** Replaces the value on the right, e.g. a switch. */
  right?: React.ReactNode;
  /** Small pill on the right that says what pressing the row does. */
  action?: { label: string; icon: React.ReactNode };
  onPress?: () => void;
  scale: number;
  tv: boolean;
}> = ({ title, detail, value, valueColor = tokens.color.inkDim, left, right, action, onPress, scale, tv }) => {
  const px = (n: number) => Math.round(n * scale);
  const content = (
    <>
      {left}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: px(8), flexWrap: 'wrap' }}>
        <Text style={{ fontSize: px(16), fontWeight: 'bold', color: tokens.color.ink }}>{title}</Text>
        {!!detail && <Text style={{ fontSize: px(14), color: tokens.color.inkDim }}>{detail}</Text>}
      </View>
      {!!value && <Text style={{ fontSize: px(15), fontWeight: 'bold', color: valueColor, flexShrink: 1, textAlign: 'right' }}>{value}</Text>}
      {right}
      {action && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: px(6),
            height: px(34),
            paddingHorizontal: px(12),
            borderRadius: tokens.radius.pill,
            backgroundColor: tokens.color.surface2,
          }}
        >
          {action.icon}
          <Text style={{ fontSize: px(14), fontWeight: 'bold', color: tokens.color.ink }}>{action.label}</Text>
        </View>
      )}
    </>
  );
  const style = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: px(12),
    paddingHorizontal: px(16),
    paddingVertical: px(12),
    minHeight: px(60),
    ...(tv && { borderRadius: px(tokens.radius.card), backgroundColor: tokens.color.surface }),
  };
  if (!onPress) return <View style={style}>{content}</View>;
  if (tv) {
    return (
      <TVFocusable onPress={onPress} focusRadius={px(tokens.radius.card)} style={style}>
        {content}
      </TVFocusable>
    );
  }
  return (
    <PressScale style={style} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      {content}
    </PressScale>
  );
};

const ConnectScreen: React.FC<ConnectScreenProps> = ({ navigation }) => {
  const phoneTopInset = useSafeAreaInsets().top;
  const appLaunch = useAppLaunch();
  const defaultPorts = configService.getDefaultShowPorts();

  const [host, setHost] = useState(configService.getNetworkConfig().defaultHost);
  const [remotePort, setRemotePort] = useState(String(defaultPorts.remote));
  const [stagePort, setStagePort] = useState(String(defaultPorts.stage));
  const [controlPort, setControlPort] = useState(String(defaultPorts.control));
  const [outputPort, setOutputPort] = useState(String(defaultPorts.output));
  const [apiPort, setApiPort] = useState(String(defaultPorts.api));
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showShareQR, setShowShareQR] = useState(false);
  const [showEditNickname, setShowEditNickname] = useState(false);
  const [editingConnection, setEditingConnection] = useState<ConnectionHistory | null>(null);
  const [animatedScanProgress] = useState(new Animated.Value(0));
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [errorModal, setErrorModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    title: '',
    message: '',
  });
  const [isPingingInterfaces, setIsPingingInterfaces] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  // Discovered computer being connected to, and the last failed attempt (shown calmly inside the scan card).
  const [connectingKey, setConnectingKey] = useState<string | null>(null);
  const [failedService, setFailedService] = useState<any | null>(null);

  // Phone layout state
  const [showManualForm, setShowManualForm] = useState(false);
  const [phoneMockServices, setPhoneMockServices] = useState<DiscoveredFreeShowInstance[] | null>(null);
  const [phoneMockScanning, setPhoneMockScanning] = useState(false);
  const [phoneMockNotice, setPhoneMockNotice] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const phoneMockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { t } = useTranslation();
  const isExpoGo = Constants.executionEnvironment === 'storeClient';

  const showError = useCallback((title: string, message: string) => {
    setErrorModal({ visible: true, title, message });
  }, []);

  const hideError = useCallback(() => {
    setErrorModal({ visible: false, title: '', message: '' });
  }, []);

  const processedHistoryItemRef = useRef(false);
  const manualDisconnectRef = useRef(false);
  const scanStoppedByUserRef = useRef(false);
  const autoStartedRef = useRef(false);
  const autoConnectExpected = useAutoConnectExpected();

  const connection = useConnection();
  const { state, actions } = connection;
  const { isConnected, connectionStatus, connectionHost, connectionName, currentShowPorts } = state;
  const navigationHandlers = useInterfaceNavigation(navigation, connectionHost, isConnected);

  const {
    connect,
    connectWithMultipleIPs,
    connectWithValidation,
    disconnect,
    updateShowPorts,
    updateCapabilities,
    cancelConnection,
  } = actions;

  const { history, actions: historyActions, settings } = useSettings();

  const discovery = useDiscovery();
  const discoveryActions = useDiscoveryActions();
  const { state: discoveryState } = discovery;
  const { discoveredServices, isDiscovering, isDiscoveryAvailable } = discoveryState;
  const { startDiscovery, stopDiscovery, clearDiscoveredServices } = discoveryActions;

  // UI progress bar reflects snappier discovery feedback than actual timeout
  const discoveryTimeout = configService.getNetworkConfig().discoveryTimeout;
  const [scanComplete, setScanComplete] = useState(false);
  const [isScanActive, setIsScanActive] = useState(false);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    clearDiscoveredServices();
    setScanComplete(false);
  }, []);

  useEffect(() => {
    if (isConnected) setIsPingingInterfaces(false);
    if (isConnected && connectionHost) {
      setHost(connectionHost);
    }
  }, [isConnected, connectionHost]);

  useEffect(() => {
    if (isScanActive) {
      setScanComplete(false);
      const start = Date.now();
      scanTimerRef.current = setInterval(() => {
        const elapsed = Date.now() - start;
        const progress = Math.min(elapsed / discoveryTimeout, 1);
        Animated.timing(animatedScanProgress, {
          toValue: progress,
          duration: appLaunch.isLoading() ? 0 : appLaunch.shouldAnimate() ? 50 : 0,
          useNativeDriver: false,
        }).start();
        if (progress >= 1) {
          clearInterval(scanTimerRef.current!);
          setScanComplete(true);
          setIsScanActive(false);
          stopDiscovery();
        }
      }, 50);
      return () => {
        if (scanTimerRef.current) clearInterval(scanTimerRef.current);
      };
    } else {
      animatedScanProgress.setValue(0);
      if (scanTimerRef.current) clearInterval(scanTimerRef.current);
    }
  }, [isScanActive, discoveryTimeout, stopDiscovery, animatedScanProgress]);

  useEffect(() => {
    if (!isDiscovering && isScanActive) {
      setIsScanActive(false);
    }
  }, [isDiscovering]);

  useEffect(() => {
    if (isDiscovering) {
      setHasSearched(true);
    }
  }, [isDiscovering]);

  useEffect(
    () => () => {
      if (phoneMockTimerRef.current) clearTimeout(phoneMockTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (!currentShowPorts) return;

    setRemotePort(currentShowPorts.remote > 0 ? String(currentShowPorts.remote) : '');
    setStagePort(currentShowPorts.stage > 0 ? String(currentShowPorts.stage) : '');
    setControlPort(currentShowPorts.control > 0 ? String(currentShowPorts.control) : '');
    setOutputPort(currentShowPorts.output > 0 ? String(currentShowPorts.output) : '');
    setApiPort(currentShowPorts.api > 0 ? String(currentShowPorts.api) : '');
  }, [currentShowPorts]);

  const handleConnect = async () => {
    try {
      setConnectError(null);
      const hostValidation = ValidationService.validateHost(host.trim());
      if (!hostValidation.isValid) {
        setConnectError(t('connectScreen.invalidAddress'));
        return;
      }

      const desiredPorts = {
        remote: parseInt(remotePort) || 0,
        stage: parseInt(stagePort) || 0,
        control: parseInt(controlPort) || 0,
        output: parseInt(outputPort) || 0,
        api: parseInt(apiPort) || 0,
      };

      const hasDesiredInterfaces = Object.values(desiredPorts).some(port => port > 0);
      if (!hasDesiredInterfaces) {
        setConnectError(t('connectScreen.noInterfaces'));
        return;
      }

      const sanitizedHost = hostValidation.sanitizedValue as string;
      const nameToUse = history.find(h => h.host === sanitizedHost)?.nickname;

      setIsPingingInterfaces(true);

      ErrorLogger.info(
        'Starting validated connection',
        'ConnectScreen',
        new Error(`Host: ${sanitizedHost}, Desired Ports: ${JSON.stringify(desiredPorts)}`)
      );

      const result = await connectWithValidation(sanitizedHost, desiredPorts, nameToUse);

      if (result.success && result.validatedPorts) {
        await settingsRepository.addToConnectionHistory(
          sanitizedHost,
          result.validatedPorts.api || configService.getNetworkConfig().defaultPort,
          nameToUse,
          result.validatedPorts
        );

        const disabledInterfaces = Object.entries(desiredPorts)
          .filter(
            ([name, port]) =>
              port > 0 && result.validatedPorts[name as keyof typeof result.validatedPorts] === 0
          )
          .map(([name]) => name);

        if (disabledInterfaces.length > 0) {
          ErrorLogger.info(
            `Connected successfully. Disabled unresponsive interfaces: ${disabledInterfaces.join(', ')}`,
            'ConnectScreen'
          );
        }

        navigation.navigate('Interface');
      } else {
        setIsPingingInterfaces(false);
        setConnectError(t('connectScreen.connectFailed'));
      }
    } catch (error) {
      setIsPingingInterfaces(false);
      ErrorLogger.error(
        'Manual connection failed',
        'ConnectScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      setConnectError(t('connectScreen.connectFailed'));
    }
  };

  const handleHistoryConnect = useCallback(
    async (historyItem: any) => {
      try {
        const hostValidation = ValidationService.validateHost(historyItem.host);
        if (!hostValidation.isValid) {
          setErrorModal({
            visible: true,
            title: 'Invalid Host',
            message: `History item has invalid host: ${hostValidation.error}`,
          });
          return;
        }

        const sanitizedHost = hostValidation.sanitizedValue as string;
        setHost(sanitizedHost);

        let desiredPorts;

        if (historyItem.showPorts) {
          const showPortsValidation = ValidationService.validateShowPorts(historyItem.showPorts);
          if (!showPortsValidation.isValid) {
            ErrorLogger.warn(
              'History item has invalid show ports, using defaults',
              'ConnectScreen',
              new Error(`Invalid ports: ${JSON.stringify(historyItem.showPorts)}`)
            );
            desiredPorts = configService.getDefaultShowPorts();
          } else {
            desiredPorts = showPortsValidation.sanitizedValue;
          }

          setRemotePort(desiredPorts.remote ? String(desiredPorts.remote) : '');
          setStagePort(desiredPorts.stage ? String(desiredPorts.stage) : '');
          setControlPort(desiredPorts.control ? String(desiredPorts.control) : '');
          setOutputPort(desiredPorts.output ? String(desiredPorts.output) : '');
          setApiPort(desiredPorts.api ? String(desiredPorts.api) : '');
        } else {
          desiredPorts = configService.getDefaultShowPorts();
          setRemotePort(String(desiredPorts.remote));
          setStagePort(String(desiredPorts.stage));
          setControlPort(String(desiredPorts.control));
          setOutputPort(String(desiredPorts.output));
          setApiPort(String(desiredPorts.api));
        }

        ErrorLogger.info(
          'Attempting connection from history with interface validation',
          'ConnectScreen',
          {
            host: sanitizedHost,
            desiredPorts: desiredPorts,
            nickname: historyItem.nickname,
          }
        );

        setIsPingingInterfaces(true);
        try {
          const result = await connectWithValidation(
            sanitizedHost,
            desiredPorts,
            historyItem.nickname
          );

          if (result.success) {
            if (navigation && typeof navigation.navigate === 'function') {
              navigation.navigate('Interface');
            } else {
              ErrorLogger.warn(
                'Connected successfully, but no navigation function available',
                'ConnectScreen'
              );
            }
          } else {
            setErrorModal({
              visible: true,
              title: 'Connection Failed',
              message: result.error || 'Failed to connect to the device',
            });
          }
        } finally {
          setIsPingingInterfaces(false);
        }
      } catch (error) {
        ErrorLogger.error(
          'History connection failed',
          'ConnectScreen',
          error instanceof Error ? error : new Error(String(error))
        );
        setErrorModal({
          visible: true,
          title: 'Connection Error',
          message: 'An unexpected error occurred while connecting',
        });
      }
    },
    [history, connectWithValidation, navigation]
  );

  const handleDisconnect = () => {
    manualDisconnectRef.current = true;
    disconnect();
  };

  const handleDiscoveredConnect = async (service: any) => {
    if (connectingKey) return;
    if (!service.capabilities || service.capabilities.length === 0) {
      setErrorModal({
        visible: true,
        title: 'No Services Available',
        message: `The FreeShow instance "${service.name}" does not have any services enabled. Please enable at least one output in FreeShow settings.`,
      });
      return;
    }

    await proceedWithConnection(service);
  };

  const serviceKey = (service: any) => `${service.name}|${service.ip || service.host}`;

  const proceedWithConnection = async (service: any) => {
    const host = service.ip || service.host;
    setConnectingKey(serviceKey(service));
    setFailedService(null);
    const ips = service.ips && service.ips.length > 0 ? service.ips : [host];
    setHost(host);
    stopDiscovery();

    try {
      const discoveredPorts = {
        remote: service.ports?.remote || 0,
        stage: service.ports?.stage || 0,
        control: service.ports?.control || 0,
        output: service.ports?.output || 0,
        api: 0, // API not broadcasted, we'll test it separately
      };

      const defaultApiPort = configService.getNetworkConfig().defaultPort;
      const nameToUse = history.find(h => ips.includes(h.host))?.nickname || service.name;

      // Test API port in parallel (don't block connection)
      const apiValidationPromise = interfacePingService.pingPort(host, defaultApiPort);

      let connected: boolean;
      if (ips.length > 1) {
        ErrorLogger.info(
          `Attempting to connect to ${ips.length} IP addresses for ${service.name}`,
          'ConnectScreen'
        );
        connected = await connectWithMultipleIPs(ips, defaultApiPort, nameToUse);
      } else {
        connected = await connect(host, defaultApiPort, nameToUse);
      }

      if (connected) {
        const apiResult = await apiValidationPromise;
        if (apiResult.isReachable) {
          discoveredPorts.api = defaultApiPort;
          ErrorLogger.info(`API interface available on port ${defaultApiPort}`, 'ConnectScreen');
        } else {
          ErrorLogger.info(
            `API interface not available on port ${defaultApiPort}`,
            'ConnectScreen'
          );
        }

        try {
          await updateShowPorts(discoveredPorts);
        } catch (error) {
          ErrorLogger.error(
            'Failed to update discovered show ports',
            'ConnectScreen',
            error instanceof Error ? error : new Error(String(error))
          );
        }
        updateCapabilities(service.capabilities || ['api']);

        const actualConnectedHost = connectionHost || host;
        await settingsRepository.addToConnectionHistory(
          actualConnectedHost,
          defaultApiPort,
          nameToUse,
          discoveredPorts
        );
        navigation.navigate('Interface');
      } else {
        setFailedService(service);
      }
    } catch (error) {
      ErrorLogger.error(
        'Auto discovery connection failed',
        'ConnectScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      setFailedService(service);
    } finally {
      setConnectingKey(null);
    }
  };

  const handleRemoveFromHistory = async (itemId: string) => {
    await historyActions.removeFromHistory(itemId);
  };

  const handleEditNickname = (item: ConnectionHistory) => {
    setEditingConnection(item);
    setShowEditNickname(true);
  };

  const handleEditConnectionName = useCallback(() => {
    if (!connectionHost) return;

    const historyItem = history.find(h => h.host === connectionHost);
    if (historyItem) {
      handleEditNickname(historyItem);
    } else {
      const placeholderItem: ConnectionHistory = {
        id: '', // Will be generated when saved
        host: connectionHost,
        showPorts: currentShowPorts || configService.getDefaultShowPorts(),
        lastUsed: new Date().toISOString(),
        nickname: connectionName && connectionName !== connectionHost ? connectionName : '',
        successfulConnections: 0,
      };
      setEditingConnection(placeholderItem);
      setShowEditNickname(true);
    }
  }, [connectionHost, connectionName, currentShowPorts, history]);

  const handleNicknameSaved = useCallback(
    async (nickname: string) => {
      await historyActions.refreshHistory();

      if (isConnected && editingConnection?.host === connectionHost) {
        actions.updateConnectionName(nickname);
      }

      setEditingConnection(null);
    },
    [historyActions, isConnected, editingConnection, connectionHost, actions]
  );

  const handleEditError = useCallback((error: string) => {
    setErrorModal({
      visible: true,
      title: 'Error',
      message: error,
    });
  }, []);

  const handleCloseEditModal = useCallback(() => {
    setShowEditNickname(false);
    setEditingConnection(null);
  }, []);

  const handleClearAllHistory = () => {
    setShowClearAllConfirm(true);
  };

  const confirmClearAllHistory = async () => {
    await historyActions.clearHistory();
    setShowClearAllConfirm(false);
  };

  const cancelClearAllHistory = () => {
    setShowClearAllConfirm(false);
  };

  useEffect(() => {
    // Navigation.addListener unavailable in sidebar layout; check getParam as fallback
    if (typeof navigation?.addListener === 'function') {
      const unsubscribe = navigation.addListener('focus', () => {
        const historyItem = navigation.getParam?.('historyItem');
        if (historyItem && !processedHistoryItemRef.current) {
          processedHistoryItemRef.current = true;
          navigation.setParams?.({ historyItem: undefined });
          handleHistoryConnect(historyItem);
        }
      });

      return () => {
        unsubscribe();
        processedHistoryItemRef.current = false;
      };
    }

    const historyItem = navigation?.getParam?.('historyItem');
    if (historyItem && !processedHistoryItemRef.current) {
      processedHistoryItemRef.current = true;
      navigation.setParams?.({ historyItem: undefined });
      handleHistoryConnect(historyItem);
    }

    return () => {
      processedHistoryItemRef.current = false;
    };
  }, [navigation, handleHistoryConnect]);

  const handleStructuredQRPayload = useCallback(
    async (payload: any) => {
      const hostValidation = ValidationService.validateHost(String(payload.host));
      if (!hostValidation.isValid) {
        showError('Invalid Host', `QR code contains invalid host: ${hostValidation.error}`);
        return;
      }

      const portsValidation = ValidationService.validateShowPorts(payload.ports);
      if (!portsValidation.isValid) {
        showError('Invalid Ports', portsValidation.error || 'QR payload contained invalid ports');
        return;
      }

      const validatedHost = hostValidation.sanitizedValue as string;
      const sanitizedShowPorts = portsValidation.sanitizedValue as {
        remote: number;
        stage: number;
        control: number;
        output: number;
        api: number;
      };
      const apiPortToUse =
        sanitizedShowPorts.api > 0
          ? sanitizedShowPorts.api
          : configService.getNetworkConfig().defaultPort;
      const historyMatch = history.find(h => h.host === validatedHost);
      const nameToUse = payload.nickname || historyMatch?.nickname;

      setHost(validatedHost);
      setRemotePort(sanitizedShowPorts.remote ? String(sanitizedShowPorts.remote) : '');
      setStagePort(sanitizedShowPorts.stage ? String(sanitizedShowPorts.stage) : '');
      setControlPort(sanitizedShowPorts.control ? String(sanitizedShowPorts.control) : '');
      setOutputPort(sanitizedShowPorts.output ? String(sanitizedShowPorts.output) : '');
      setApiPort(sanitizedShowPorts.api ? String(sanitizedShowPorts.api) : '');

      try {
        const connected = await connect(validatedHost, apiPortToUse, nameToUse);
        if (connected) {
          try {
            await updateShowPorts(sanitizedShowPorts);
          } catch (error) {
            ErrorLogger.error(
              'Failed to update show ports after QR scan connection',
              'ConnectScreen',
              error instanceof Error ? error : new Error(String(error))
            );
          }
          await settingsRepository.addToConnectionHistory(
            validatedHost,
            apiPortToUse,
            nameToUse,
            sanitizedShowPorts
          );
          navigation.navigate('Interface');
        }
      } catch (connectionError) {
        ErrorLogger.error(
          'Auto-connection from structured QR failed',
          'ConnectScreen',
          connectionError instanceof Error ? connectionError : new Error(String(connectionError))
        );
        showError(
          'Connection Failed',
          'Could not connect using the scanned connection. Please ensure FreeShow is running and try again.'
        );
      }
    },
    [history, connect, updateShowPorts, navigation, showError]
  );

  const handleLegacyQRFormat = useCallback(
    async (sanitizedContent: string) => {
      let extractedHost = sanitizedContent;
      try {
        const url = new URL(sanitizedContent);
        extractedHost = url.hostname;
      } catch {
        // content is IP/hostname, not URL
      }

      const hostValidation = ValidationService.validateHost(extractedHost);
      if (!hostValidation.isValid) {
        showError('Invalid Host', `QR code contains invalid host: ${hostValidation.error}`);
        return;
      }

      const validatedHost = hostValidation.sanitizedValue as string;

      setHost(validatedHost);

      try {
        const portsToValidate = {
          remote: remotePort,
          stage: stagePort,
          control: controlPort,
          output: outputPort,
          api: apiPort,
        };

        const validatedPorts: any = {};
        for (const [portName, portValue] of Object.entries(portsToValidate)) {
          const portValidation = ValidationService.validatePort(portValue);
          if (!portValidation.isValid) {
            showError(
              'Connection Error',
              `Invalid ${portName} port configuration. Please check your port settings and try again.`
            );
            return;
          }
          validatedPorts[portName] = portValidation.sanitizedValue;
        }

        // Additional validation for show ports as a group
        const showPortsValidation = ValidationService.validateShowPorts(validatedPorts);
        if (!showPortsValidation.isValid) {
          showError(
            'Port Configuration Error',
            showPortsValidation.error || 'Invalid port configuration. Please check your settings.'
          );
          return;
        }

        const sanitizedShowPorts = showPortsValidation.sanitizedValue;
        const defaultPort = configService.getNetworkConfig().defaultPort;

        const historyMatch = history.find(h => h.host === validatedHost);
        const nameToUse = historyMatch?.nickname;

        const connected = await connect(validatedHost, defaultPort, nameToUse);

        if (connected) {
          try {
            await updateShowPorts(sanitizedShowPorts);
          } catch (error) {
            ErrorLogger.error(
              'Failed to update show ports after QR auto-connection',
              'ConnectScreen',
              error instanceof Error ? error : new Error(String(error))
            );
          }
          navigation.navigate('Interface');
        }
      } catch (connectionError) {
        ErrorLogger.error(
          'Auto-connection from QR scan failed',
          'ConnectScreen',
          connectionError instanceof Error ? connectionError : new Error(String(connectionError))
        );
        showError(
          'Connection Failed',
          'Could not connect to the scanned FreeShow instance. Please check that FreeShow is running and try again.'
        );
      }
    },
    [
      remotePort,
      stagePort,
      controlPort,
      outputPort,
      apiPort,
      history,
      connect,
      updateShowPorts,
      navigation,
      showError,
    ]
  );

  const handleScanPress = () => {
    if (isScanActive) {
      stopDiscovery();
      setIsScanActive(false);
      setScanComplete(false);
      animatedScanProgress.setValue(0);
      if (scanTimerRef.current) {
        clearInterval(scanTimerRef.current);
      }
    } else {
      clearDiscoveredServices();
      setScanComplete(false);
      setIsScanActive(true);
      animatedScanProgress.setValue(0);
      startDiscovery();
    }
  };

  const stopPhoneScan = useCallback(() => {
    if (phoneMockTimerRef.current) {
      clearTimeout(phoneMockTimerRef.current);
      phoneMockTimerRef.current = null;
    }
    setPhoneMockScanning(false);

    if (isDiscovering) {
      stopDiscovery();
    }

    setIsScanActive(false);
    setScanComplete(false);
    animatedScanProgress.setValue(0);
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  }, [isDiscovering, stopDiscovery, animatedScanProgress]);

  const handlePhoneScanPress = useCallback(() => {
    const isScanningNow = phoneMockScanning || isScanActive || isDiscovering;

    if (isScanningNow) {
      scanStoppedByUserRef.current = true;
      stopPhoneScan();
      return;
    }

    scanStoppedByUserRef.current = false;
    manualDisconnectRef.current = false;
    autoConnectedThisSession.clear();

    setHasSearched(true);
    setFailedService(null);
    setScanComplete(false);
    setPhoneMockServices(null);

    if (isExpoGo) {
      setPhoneMockNotice(true);
      setPhoneMockScanning(true);
      phoneMockTimerRef.current = setTimeout(() => {
        setPhoneMockServices(createExpoGoMockServices());
        setPhoneMockScanning(false);
        phoneMockTimerRef.current = null;
      }, 1600);
      return;
    }

    clearDiscoveredServices();
    setIsScanActive(true);
    animatedScanProgress.setValue(0);
    startDiscovery();
  }, [
    phoneMockScanning,
    isScanActive,
    isDiscovering,
    isExpoGo,
    stopPhoneScan,
    clearDiscoveredServices,
    startDiscovery,
    animatedScanProgress,
  ]);

  const handleQRScan = async (scannedContent: string) => {    try {
      const qrValidation = ValidationService.validateQRContent(scannedContent);
      if (!qrValidation.isValid) {
        showError('Invalid QR Code', qrValidation.error || 'The QR code contains invalid content');
        setShowQRScanner(false);
        return;
      }

      const value = qrValidation.sanitizedValue as any;

      if (value && typeof value === 'object' && value.type === 'freeshow-remote-connection') {
        await handleStructuredQRPayload(value);
        setShowQRScanner(false);
        return;
      }

      await handleLegacyQRFormat(value as string);
      setShowQRScanner(false);
    } catch (error) {
      ErrorLogger.error(
        'QR scan processing failed',
        'ConnectScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      showError('QR Scan Error', 'Failed to process QR code content');
      setShowQRScanner(false);
    }
  };

  const isConnecting = connectionStatus === 'connecting';
  const { isTV } = getDeviceType();
  const isPhone = isPhoneLayout();

  const toggleInterface = async (id: string, on: boolean) => {
    if (!currentShowPorts) return;
    const next = { ...currentShowPorts } as Record<string, number>;
    next[id] = on ? 0 : (configService.getDefaultShowPorts() as unknown as Record<string, number>)[id];
    if (!Object.values(next).some(port => port > 0)) {
      showError(t('modals.disableInterface.cannotDisable'), t('modals.disableInterface.cannotDisableMessage'));
      return;
    }
    try {
      await actions.updateShowPorts(next as typeof currentShowPorts);
    } catch {
      showError(t('common.error'), t(on ? 'errors.failedToDisableInterface' : 'errors.failedToEnableInterface'));
    }
  };

  const renderConnectedContent = (options: {
    scale: number;
    tv: boolean;
    padH: number;
    padTop: number;
    padBottom: number;
  }) => {
    const { scale, tv, padH, padTop, padBottom } = options;
    const px = (value: number) => Math.round(value * scale);

    const hasName = !!connectionName?.trim() && connectionName.trim() !== connectionHost;
    const ports = (currentShowPorts ?? {}) as unknown as Record<string, number>;
    const interfaces = configService.createShowOptions(ports).map(option => ({ ...option, port: ports[option.id] ?? 0 }));

    const labelSize = px(15);
    const groupLabel = (label: string) => (
      <Text style={{ fontSize: labelSize, fontWeight: 'bold', color: tokens.color.inkDim, marginHorizontal: 4, marginTop: px(22), marginBottom: px(10) }}>
        {label}
      </Text>
    );

    return (
      <View style={{ flex: 1 }}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{ paddingHorizontal: padH, paddingTop: padTop, paddingBottom: padBottom }}
          showsVerticalScrollIndicator={false}
        >
          <ScreenTitle title={t('navigation.connect')} scale={scale} tv={tv} />

          <ServerHeader
            isConnected
            isConnecting={false}
            connectionName={connectionName}
            connectionHost={connectionHost}
            onPressConnect={() => undefined}
            onCancelConnect={cancelConnection}
            onEditName={handleEditConnectionName}
            onDisconnect={handleDisconnect}
            scale={scale}
            hasTVPreferredFocus={tv}
          />

          {groupLabel(t('connectScreen.interfaces'))}
          <InfoGroup scale={scale} tv={tv}>
            {interfaces.map(show => {
              const on = show.port > 0;
              const title = t(`interfaces.${show.id}.title`, { defaultValue: show.title });
              return (
                <InfoRow
                  key={show.id}
                  scale={scale}
                  tv={tv}
                  title={title}
                  detail={on ? String(show.port) : t('connectScreen.off')}
                  left={<InterfaceTile id={show.id} size={px(36)} />}
                  right={
                    tv ? (
                      <Text style={{ fontSize: px(15), fontWeight: 'bold', color: on ? tokens.color.ink : tokens.color.inkFaint }}>
                        {on ? t('connectScreen.on') : t('connectScreen.off')}
                      </Text>
                    ) : (
                      <Switch
                        value={on}
                        onValueChange={() => toggleInterface(show.id, on)}
                        trackColor={{ false: tokens.color.surface2, true: tokens.color.accent }}
                        thumbColor="#ffffff"
                        accessibilityLabel={title}
                      />
                    )
                  }
                  onPress={tv ? () => toggleInterface(show.id, on) : on ? () => navigationHandlers.handleShowSelect(show) : undefined}
                />
              );
            })}
          </InfoGroup>

          {groupLabel(t('connectScreen.connection'))}
          <InfoGroup scale={scale} tv={tv}>
            <InfoRow
              scale={scale}
              tv={tv}
              title={t('connectScreen.address')}
              value={connectionHost ?? ''}
              valueColor={tokens.color.ink}
              action={{ label: t('connectScreen.copy'), icon: <Copy size={px(16)} color={tokens.color.ink} weight="bold" /> }}
              onPress={() => connectionHost && Clipboard.setStringAsync(connectionHost)}
            />
            <InfoRow
              scale={scale}
              tv={tv}
              title={t('connectScreen.nameLabel')}
              value={hasName ? connectionName!.trim() : t('connectScreen.notSet')}
              valueColor={hasName ? tokens.color.ink : tokens.color.inkFaint}
              action={{ label: t('connectScreen.rename'), icon: <PencilSimple size={px(16)} color={tokens.color.ink} weight="bold" /> }}
              onPress={handleEditConnectionName}
            />
            <InfoRow
              scale={scale}
              tv={tv}
              title={t('connectScreen.shareLabel')}
              value={t('connectScreen.shareHint')}
              action={{ label: t('common.share'), icon: <QrCode size={px(16)} color={tokens.color.ink} weight="bold" /> }}
              onPress={() => setShowShareQR(true)}
            />
          </InfoGroup>

          <View style={{ alignItems: 'center', marginTop: px(28) }}>
            <PillButton kind="danger" label={t('common.disconnect')} onPress={handleDisconnect} />
          </View>
        </ScrollView>
        <ErrorModal
          visible={navigationHandlers.errorModal.visible}
          title={navigationHandlers.errorModal.title}
          message={navigationHandlers.errorModal.message}
          onClose={navigationHandlers.hideError}
        />
      </View>
    );
  };

  const phoneLayout = { scale: 1, tv: false, padH: 16, padTop: phoneTopInset + 28, padBottom: 120 };
  const connectedContent = isConnected ? renderConnectedContent(isPhone ? phoneLayout : getWideLayout()) : null;

  const connectionForm = (
    <ConnectionForm
      host={host}
      setHost={value => {
        setConnectError(null);
        setHost(value);
      }}
      remotePort={remotePort}
      setRemotePort={setRemotePort}
      stagePort={stagePort}
      setStagePort={setStagePort}
      controlPort={controlPort}
      setControlPort={setControlPort}
      outputPort={outputPort}
      setOutputPort={setOutputPort}
      apiPort={apiPort}
      setApiPort={setApiPort}
      showAdvanced={showAdvanced}
      setShowAdvanced={setShowAdvanced}
      isConnected={isConnected}
      isConnecting={isConnecting || isPingingInterfaces}
      onConnect={handleConnect}
      onDisconnect={handleDisconnect}
      onCancelConnection={cancelConnection}
      onShowQRScanner={() => setShowQRScanner(true)}
      onShowShareQR={() => setShowShareQR(true)}
      navigation={navigation}
      scale={isPhone ? 1 : getWideLayout().scale}
      error={connectError}
    />
  );

  // Phone layout state
  const phoneServices = phoneMockServices ?? (discoveredServices as DiscoveredFreeShowInstance[]);
  const phoneScanning = phoneMockScanning || isScanActive || isDiscovering;
  const discoveryUnavailable = !isExpoGo && !isDiscoveryAvailable;
  const phoneScanState: ScanCardState =
    phoneServices.length > 0
      ? phoneScanning
        ? 'scanning'
        : 'done'
      : discoveryUnavailable
        ? 'unavailable'
        : phoneScanning
          ? 'scanning'
          : hasSearched
            ? 'empty'
            : 'idle';

  // Scan automatically once when the app opens without a connection.
  useEffect(() => {
    if (autoStartedRef.current || autoConnectExpected === null || isConnected || isExpoGo) return;
    // When a saved connection is about to reconnect, wait for that attempt to finish (4s at most).
    const waitForReconnect = autoConnectExpected && !state.autoConnectAttempted;
    const timer = setTimeout(
      () => {
        autoStartedRef.current = true;
        if (!isConnectedRef.current && !isConnectingRef.current && !scanningRef.current) {
          handlePhoneScanRef.current();
        }
      },
      waitForReconnect ? 4000 : 0
    );
    return () => clearTimeout(timer);
  }, [autoConnectExpected, state.autoConnectAttempted]);

  // When a scan ends with exactly one computer, connect to it (once per session).
  useEffect(() => {
    if (phoneScanning || !hasSearched || scanStoppedByUserRef.current) return;
    if (isConnected || isConnecting || manualDisconnectRef.current || isExpoGo) return;
    if (phoneServices.length !== 1) return;
    const service = phoneServices[0];
    if (!service.capabilities || service.capabilities.length === 0) return;
    const key = `${service.name}|${service.ip || service.host}`;
    if (autoConnectedThisSession.has(key)) return;
    autoConnectedThisSession.add(key);
    proceedWithConnection(service);
  }, [phoneScanning, phoneServices.length, isConnected, isConnecting]);

  const isConnectedRef = useRef(isConnected);
  const isConnectingRef = useRef(isConnecting);
  const scanningRef = useRef(phoneScanning);
  scanningRef.current = phoneScanning;
  const handlePhoneScanRef = useRef(handlePhoneScanPress);
  isConnectedRef.current = isConnected;
  isConnectingRef.current = isConnecting;
  handlePhoneScanRef.current = handlePhoneScanPress;

  const renderHistorySubtitle = (item: ConnectionHistory) => {
    const lastConnected = t('connectScreen.lastConnected', {
      date: new Date(item.lastUsed).toLocaleDateString(),
    });
    return item.nickname && item.nickname !== item.host
      ? `${item.host} · ${lastConnected}`
      : lastConnected;
  };

  const renderConnectContent = (options: {
    scale: number;
    tv: boolean;
    padH: number;
    padTop: number;
    padBottom: number;
  }) => {
    const { scale, tv, padH, padTop, padBottom } = options;
    const px = (value: number) => Math.round(value * scale);
    const iconButtonStyle = {
      width: px(56),
      height: px(56),
      borderRadius: Math.round(tokens.radius.card * scale),
      backgroundColor: tokens.color.surface,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    };

    const renderServiceRow = (service: DiscoveredFreeShowInstance) => {
      const hasServices = !!service.capabilities && service.capabilities.length > 0;
      const isCurrent =
        isConnected &&
        !!connectionHost &&
        (service.ip === connectionHost ||
          service.host === connectionHost ||
          (service.ips || []).includes(connectionHost));

      return (
        <ComputerRow
          key={`${service.ip}-${service.name}`}
          flat
          name={service.name || service.host || service.ip}
          subtitle={service.ip}
          meta={service.meta}
          capabilities={service.capabilities}
          connected={isCurrent}
          connecting={connectingKey === serviceKey(service)}
          disabled={!hasServices || isExpoGo}
          onPress={() => handleDiscoveredConnect(service)}
          accessibilityLabel={`Connect to ${service.name || service.ip}`}
          accessibilityHint={
            hasServices
              ? 'Tap to connect to this FreeShow computer'
              : 'This computer has no interfaces enabled'
          }
          scale={scale}
        />
      );
    };

    const actionBar = (
      <ActionBar
        scale={scale}
        items={[
          {
            key: 'qr',
            label: t('connectScreen.scanQrCode'),
            icon: <QrCode size={20} color={tokens.color.accent} weight="bold" />,
            onPress: () => setShowQRScanner(true),
            hint: 'Open the camera to scan a connection QR code',
          },
          {
            key: 'manual',
            label: t('connectScreen.enterAddress'),
            icon: <Keyboard size={20} color={tokens.color.accent} weight="bold" />,
            onPress: () => setShowManualForm(open => !open),
            active: showManualForm,
            hint: 'Enter a server address and interface ports manually',
          },
        ]}
      />
    );

    const body = (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{
            paddingHorizontal: padH,
            paddingTop: padTop,
            paddingBottom: padBottom,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ width: '100%', maxWidth: px(560), alignSelf: 'center' }}>
            <ConnectHero
              state={phoneScanState}
              count={phoneServices.length}
              onPress={handlePhoneScanPress}
              errorText={failedService ? t('scanCard.connectFailed', { name: failedService.name || failedService.ip }) : null}
              onRetry={failedService ? () => proceedWithConnection(failedService) : undefined}
              items={phoneServices.map(service => ({
                key: `${service.ip}-${service.name}`,
                name: service.name || service.host || service.ip,
                meta: service.meta,
                row: renderServiceRow(service),
              }))}
              actions={actionBar}
              scale={scale}
              hasTVPreferredFocus={tv}
            />
          </View>

          {isExpoGo && phoneMockNotice && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(6), marginTop: px(10), marginHorizontal: px(4) }}>
              <Info size={px(14)} color={tokens.color.inkFaint} weight="regular" />
              <Text style={{ flex: 1, fontSize: px(12), color: tokens.color.inkFaint }}>
                {t('quickConnect.expoGoNotice')}
              </Text>
            </View>
          )}


          {showManualForm && <View style={{ marginTop: px(16) }}>{connectionForm}</View>}

          {history.length > 0 && (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: px(4), marginTop: px(22), marginBottom: px(12) }}>
                <Text style={{ fontSize: px(17), fontWeight: 'bold', color: tokens.color.ink }}>
                  {t('connectScreen.recent')}
                </Text>
                {tv ? (
                  <TVFocusable
                    onPress={handleClearAllHistory}
                    focusRadius={px(12)}
                    style={{ paddingVertical: px(8), paddingHorizontal: px(10) }}
                  >
                    <Text style={{ fontSize: px(14), color: tokens.color.inkDim }}>{t('quickConnect.clearAll')}</Text>
                  </TVFocusable>
                ) : (
                  <PressScale
                    onPress={handleClearAllHistory}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t('quickConnect.clearAll')}
                  >
                    <Text style={{ fontSize: px(14), color: tokens.color.inkDim }}>{t('quickConnect.clearAll')}</Text>
                  </PressScale>
                )}
              </View>

              <View style={{ gap: px(10) }}>
                {history.slice(0, 3).map(item => {
                  const isCurrent = isConnected && !!connectionHost && item.host === connectionHost;
                  const row = (
                    <ComputerRow
                      key={item.id}
                      name={item.nickname || item.host}
                      subtitle={renderHistorySubtitle(item)}
                      connected={isCurrent}
                      showChevron={false}
                      onPress={() => handleHistoryConnect(item)}
                      accessibilityLabel={`Connect to ${item.nickname || item.host}`}
                      accessibilityHint="Tap to reconnect to this previously used FreeShow computer"
                      scale={scale}
                      trailing={
                        tv ? undefined : (
                          <>
                            <PressScale
                              style={styles.rowAction}
                              onPress={event => {
                                event.stopPropagation();
                                handleEditNickname(item);
                              }}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityRole="button"
                              accessibilityLabel="Rename this computer"
                            >
                              <PencilSimple size={px(18)} color={tokens.color.inkDim} weight="regular" />
                            </PressScale>
                            <PressScale
                              style={styles.rowAction}
                              onPress={event => {
                                event.stopPropagation();
                                handleRemoveFromHistory(item.id);
                              }}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityRole="button"
                              accessibilityLabel="Remove this computer from recent connections"
                            >
                              <Trash size={px(18)} color={tokens.color.inkDim} weight="regular" />
                            </PressScale>
                          </>
                        )
                      }
                    />
                  );

                  if (!tv) return row;

                  return (
                    <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: px(8) }}>
                      <View style={{ flex: 1 }}>{row}</View>
                      <TVFocusable
                        onPress={() => handleEditNickname(item)}
                        focusRadius={Math.round(tokens.radius.card * scale)}
                        style={iconButtonStyle}
                      >
                        <PencilSimple size={px(22)} color={tokens.color.inkDim} weight="regular" />
                      </TVFocusable>
                      <TVFocusable
                        onPress={() => handleRemoveFromHistory(item.id)}
                        focusRadius={Math.round(tokens.radius.card * scale)}
                        style={iconButtonStyle}
                      >
                        <Trash size={px(22)} color={tokens.color.inkDim} weight="regular" />
                      </TVFocusable>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    );

    if (tv) {
      return <View style={{ flex: 1 }}>{body}</View>;
    }

    return (
      <SafeAreaView style={styles.phoneContainer} edges={['left', 'right']}>
        {body}
      </SafeAreaView>
    );
  };

  const disconnectedContent = !isConnected
    ? isPhone
      ? renderConnectContent(phoneLayout)
      : renderConnectContent(getWideLayout())
    : null;

  return (
    <>
      {connectedContent}
      {disconnectedContent}

      <EditNicknameModal
        visible={showEditNickname}
        connection={editingConnection}
        onClose={handleCloseEditModal}
        onSaved={handleNicknameSaved}
        onError={handleEditError}
      />

      <QRScannerModal
        visible={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        onScan={handleQRScan}
      />

      <ConfirmationModal
        visible={showClearAllConfirm}
        title="Clear All History"
        message="Are you sure you want to remove all connection history? This action cannot be undone."
        confirmText="Clear All"
        cancelText="Cancel"
        confirmStyle="destructive"
        icon="warning-outline"
        onConfirm={confirmClearAllHistory}
        onCancel={cancelClearAllHistory}
      />

      <ErrorModal
        visible={errorModal.visible}
        title={errorModal.title}
        message={errorModal.message}
        onClose={hideError}
      />

      <ShareQRModal
        visible={showShareQR}
        onClose={() => {
          setShowShareQR(false);
        }}
        host={connectionHost || host}
        port={String(configService.getNetworkConfig().defaultPort)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  phoneContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  rowAction: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});

export default ConnectScreen;
