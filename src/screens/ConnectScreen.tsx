import Constants from 'expo-constants';
import { Check, Info, Keyboard, PencilSimple, Power, QrCode, Trash } from 'phosphor-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmationModal from '../components/ConfirmationModal';
import ConnectedScreen from '../components/ConnectedScreen';
import EditNicknameModal from '../components/EditNicknameModal';
import ErrorModal from '../components/ErrorModal';
import QRScannerModal from '../components/QRScannerModal';
import ShareQRModal from '../components/ShareQRModal';
import ActionTile from '../components/connect/ActionTile';
import ComputerRow, { ComputerRowSkeleton } from '../components/connect/ComputerRow';
import ServerHeader from '../components/home/ServerHeader';
import ScanCard, { ScanCardState } from '../components/connect/ScanCard';
import { configService } from '../config/AppConfig';
import { useConnection, useDiscovery, useDiscoveryActions, useSettings } from '../contexts';
import { useAppLaunch } from '../hooks/useAppLaunch';
import { ConnectionHistory, settingsRepository } from '../repositories';
import { DiscoveredFreeShowInstance } from '../services/AutoDiscoveryService';
import { ErrorLogger } from '../services/ErrorLogger';
import { ValidationService } from '../services/InputValidationService';
import { interfacePingService } from '../services/InterfacePingService';
import { FreeShowTheme } from '../theme/FreeShowTheme';
import { tokens } from '../theme/tokens';
import TVFocusable from '../components/TVFocusable';
import { createExpoGoMockServices } from '../utils/expoGoMocks';
import { getDeviceType, getWideLayout, isPhoneLayout } from '../utils/navigationUtils';
import ScreenTitle from '../components/ScreenTitle';
import ConnectionForm from './ConnectScreen/ConnectionForm';

interface ConnectScreenProps {
  navigation: any;
}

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
  const [showQrModalVisible, setShowQrModalVisible] = useState(false);
  const [connectionPulse] = useState(new Animated.Value(1));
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

  const connection = useConnection();
  const { state, actions } = connection;
  const { isConnected, connectionStatus, connectionHost, connectionName, currentShowPorts } = state;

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
      const hostValidation = ValidationService.validateHost(host.trim());
      if (!hostValidation.isValid) {
        showError('Invalid Host', hostValidation.error || 'Please enter a valid host address');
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
        showError(
          'No Interfaces Enabled',
          'Please enable at least one interface to connect to FreeShow.'
        );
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
      setIsPingingInterfaces(false);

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
        showError(
          'Connection Failed',
          result.error || 'Unable to connect to FreeShow. Please check your settings and try again.'
        );
      }
    } catch (error) {
      setIsPingingInterfaces(false);
      ErrorLogger.error(
        'Manual connection failed',
        'ConnectScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      setErrorModal({
        visible: true,
        title: 'Connection Error',
        message: 'Failed to connect to FreeShow. Please check your connection and try again.',
      });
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
    disconnect();
  };

  const handleDiscoveredConnect = async (service: any) => {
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

  const proceedWithConnection = async (service: any) => {
    const host = service.ip || service.host;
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
      }
    } catch (error) {
      ErrorLogger.error(
        'Auto discovery connection failed',
        'ConnectScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      setErrorModal({
        visible: true,
        title: 'Connection Error',
        message: `Failed to connect to "${service.name}". Please ensure FreeShow is running.`,
      });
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
        nickname: connectionName || connectionHost,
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
      stopPhoneScan();
      return;
    }

    setHasSearched(true);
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

  const renderConnectedContent = (options: {
    scale: number;
    tv: boolean;
    padH: number;
    padTop: number;
    padBottom: number;
  }) => {
    const { scale, tv, padH, padTop, padBottom } = options;
    const px = (value: number) => Math.round(value * scale);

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

          <View style={{ flexDirection: 'row', gap: px(12), marginTop: px(20) }}>
            <ActionTile
              label={t('common.share')}
              icon={<QrCode size={px(24)} color={tokens.color.accent} weight="regular" />}
              onPress={() => setShowShareQR(true)}
              accessibilityHint="Show a QR code for this connection"
              scale={scale}
              hasTVPreferredFocus={false}
            />
            <ActionTile
              label={t('common.disconnect')}
              icon={<Power size={px(24)} color={tokens.color.accent} weight="regular" />}
              onPress={handleDisconnect}
              accessibilityHint="End the current connection"
              scale={scale}
            />
          </View>
        </ScrollView>
      </View>
    );
  };

  const connectedContent = isConnected
    ? isPhone
      ? (
        <ConnectedScreen
          connectionName={connectionName}
          connectionHost={connectionHost}
          currentShowPorts={currentShowPorts}
          onDisconnect={handleDisconnect}
          onShowQRCode={() => setShowQrModalVisible(true)}
          onEditNickname={() => {
            let currentConnection = history.find(
              item => item.host === connectionHost && item.showPorts?.api === currentShowPorts?.api
            );

            if (!currentConnection) {
              currentConnection = {
                id: connectionHost || 'unknown',
                host: connectionHost || 'unknown',
                nickname: connectionName || undefined,
                lastUsed: new Date().toISOString(),
                successfulConnections: 1,
                showPorts: currentShowPorts || undefined,
              };
            }

            handleEditNickname(currentConnection);
          }}
        />
        )
      : renderConnectedContent(getWideLayout())
    : null;

  const connectionForm = (
    <ConnectionForm
      host={host}
      setHost={setHost}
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
    />
  );

  // Phone layout state
  const phoneServices = phoneMockServices ?? (discoveredServices as DiscoveredFreeShowInstance[]);
  const phoneScanning = phoneMockScanning || isScanActive || isDiscovering;
  const phoneScanState: ScanCardState = phoneScanning
    ? 'scanning'
    : phoneServices.length > 0
      ? 'done'
      : hasSearched
        ? 'empty'
        : 'idle';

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

    const body = (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
          <ScreenTitle title={t('navigation.connect')} scale={scale} tv={tv} />

          {isConnecting && (
            <Text style={{ fontSize: px(13), color: tokens.color.inkDim, marginHorizontal: px(4), marginTop: -px(10), marginBottom: px(12) }}>
              {t('connectStatus.attemptingToConnect')}
            </Text>
          )}

          <ScanCard
            state={phoneScanState}
            count={phoneServices.length}
            onPress={handlePhoneScanPress}
            scale={scale}
            hasTVPreferredFocus={tv}
          />

          {isExpoGo && phoneMockNotice && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(6), marginTop: px(10), marginHorizontal: px(4) }}>
              <Info size={px(14)} color={tokens.color.inkFaint} weight="regular" />
              <Text style={{ flex: 1, fontSize: px(12), color: tokens.color.inkFaint }}>
                {t('quickConnect.expoGoNotice')}
              </Text>
            </View>
          )}

          {(phoneScanning || phoneServices.length > 0) && (
            <Text
              style={{
                fontSize: px(17),
                fontWeight: 'bold',
                color: tokens.color.ink,
                marginHorizontal: px(4),
                marginTop: px(22),
                marginBottom: px(12),
              }}
            >
              {phoneScanning ? t('connectScreen.foundSoFar') : t('connectScreen.onYourNetwork')}
            </Text>
          )}

          <View style={{ gap: px(10) }}>
            {phoneServices.map(service => {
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
                  name={service.name || service.host || service.ip}
                  subtitle={service.ip}
                  meta={service.meta}
                  capabilities={service.capabilities}
                  connected={isCurrent}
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
            })}

            {phoneScanning && (
              <>
                <ComputerRowSkeleton scale={scale} />
                <ComputerRowSkeleton scale={scale} />
              </>
            )}
          </View>

          <View style={{ flexDirection: 'row', gap: px(12), marginTop: px(20) }}>
            <ActionTile
              label={t('connectScreen.scanQrCode')}
              icon={<QrCode size={px(24)} color={tokens.color.accent} weight="regular" />}
              onPress={() => setShowQRScanner(true)}
              accessibilityHint="Open the camera to scan a connection QR code"
              scale={scale}
              hasTVPreferredFocus={false}
            />
            <ActionTile
              label={t('connectScreen.enterAddress')}
              icon={<Keyboard size={px(24)} color={tokens.color.accent} weight="regular" />}
              onPress={() => setShowManualForm(open => !open)}
              active={showManualForm}
              accessibilityHint="Enter a server address and interface ports manually"
              scale={scale}
            />
          </View>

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
                  <TouchableOpacity
                    onPress={handleClearAllHistory}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t('quickConnect.clearAll')}
                  >
                    <Text style={{ fontSize: px(14), color: tokens.color.inkDim }}>{t('quickConnect.clearAll')}</Text>
                  </TouchableOpacity>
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
                            <TouchableOpacity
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
                            </TouchableOpacity>
                            <TouchableOpacity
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
                            </TouchableOpacity>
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

          {phoneScanState === 'empty' && (
            <View
              style={{
                marginTop: px(22),
                borderRadius: Math.round(tokens.radius.card * scale),
                backgroundColor: tokens.color.surface,
                padding: px(18),
              }}
            >
              <Text style={{ fontSize: px(15), fontWeight: 'bold', color: tokens.color.ink, marginBottom: px(10) }}>
                {t('connectionHelp.notShowingUp')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: px(8), marginTop: px(6) }}>
                <Check size={px(14)} color={tokens.color.accent} weight="bold" />
                <Text style={{ flex: 1, fontSize: px(13), lineHeight: px(18), color: tokens.color.inkDim }}>
                  {t('connectionHelp.sameNetwork')}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: px(8), marginTop: px(6) }}>
                <Check size={px(14)} color={tokens.color.accent} weight="bold" />
                <Text style={{ flex: 1, fontSize: px(13), lineHeight: px(18), color: tokens.color.inkDim }}>
                  {t('connectionHelp.useLocalIP')}
                </Text>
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
      ? renderConnectContent({
          scale: 1,
          tv: false,
          padH: 16,
          padTop: phoneTopInset + 12,
          padBottom: 120,
        })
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
        visible={showShareQR || showQrModalVisible}
        onClose={() => {
          setShowShareQR(false);
          setShowQrModalVisible(false);
        }}
        host={connectionHost || host}
        port={String(configService.getNetworkConfig().defaultPort)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: FreeShowTheme.spacing.lg,
    paddingTop: FreeShowTheme.spacing.md,
    paddingBottom: FreeShowTheme.spacing.xxxl,
  },
  scrollContentWithFloatingNav: {
    paddingHorizontal: FreeShowTheme.spacing.lg,
    paddingTop: FreeShowTheme.spacing.md,
    paddingBottom: 120,
  },

  // Phone layout
  phoneContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  phoneScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 120,
  },
  phoneTitle: {
    fontSize: 34,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginHorizontal: 4,
    marginBottom: 18,
  },
  statusLine: {
    fontSize: 13,
    color: tokens.color.inkDim,
    marginHorizontal: 4,
    marginTop: -10,
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginHorizontal: 4,
  },
  headingSpacing: {
    marginTop: 22,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 4,
  },
  clearAllText: {
    fontSize: 14,
    color: tokens.color.inkDim,
  },
  rows: {
    gap: 10,
  },
  rowAction: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  mockNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    marginHorizontal: 4,
  },
  mockNoticeText: {
    flex: 1,
    fontSize: 12,
    color: tokens.color.inkFaint,
  },
  tileRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  manualForm: {
    marginTop: 16,
  },
  helpCard: {
    marginTop: 22,
    borderRadius: tokens.radius.card,
    backgroundColor: tokens.color.surface,
    padding: 18,
  },
  helpTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginBottom: 10,
  },
  helpLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 6,
  },
  helpText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: tokens.color.inkDim,
  },
});

export default ConnectScreen;
