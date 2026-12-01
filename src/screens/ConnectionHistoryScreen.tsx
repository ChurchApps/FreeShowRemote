import { CaretLeft, ClockCounterClockwise, PencilSimple, Trash } from 'phosphor-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmationModal from '../components/ConfirmationModal';
import EditNicknameModal from '../components/EditNicknameModal';
import { DeviceIcon } from '../components/DeviceIcon';
import ErrorModal from '../components/ErrorModal';
import PillButton from '../components/PillButton';
import PressScale from '../components/PressScale';
import ScreenTitle from '../components/ScreenTitle';
import StateView from '../components/StateView';
import TVFocusable from '../components/TVFocusable';
import { configService } from '../config/AppConfig';
import { useConnection, useSettings } from '../contexts';
import { ConnectionHistory } from '../repositories';
import { ErrorLogger } from '../services/ErrorLogger';
import { ValidationService } from '../services/InputValidationService';
import { interfacePingService } from '../services/InterfacePingService';
import { tokens } from '../theme/tokens';
import { deviceKind } from '../utils/deviceKind';
import { getWideLayout, isPhoneLayout } from '../utils/navigationUtils';

interface ConnectionHistoryScreenProps {
  navigation: any;
}

const IconButton: React.FC<{ onPress: () => void; label: string; tv: boolean; scale: number; children: React.ReactNode }> = ({ onPress, label, tv, scale, children }) => {
  const size = Math.round(44 * scale);
  const style = { width: size, height: size, borderRadius: size / 2, backgroundColor: tokens.color.surface2, alignItems: 'center' as const, justifyContent: 'center' as const };
  if (tv) {
    return (
      <TVFocusable onPress={onPress} focusRadius={size / 2} style={style}>
        {children}
      </TVFocusable>
    );
  }
  return (
    <PressScale onPress={onPress} style={style} accessibilityRole="button" accessibilityLabel={label}>
      {children}
    </PressScale>
  );
};

const portsLine = (p: NonNullable<ConnectionHistory['showPorts']>) => `Remote ${p.remote}, Stage ${p.stage}, Control ${p.control}, Output ${p.output}`;

const ConnectionHistoryScreen: React.FC<ConnectionHistoryScreenProps> = React.memo(({ navigation }) => {
  const topInset = useSafeAreaInsets().top;
  const { scale, tv, padH, padTop, padBottom } = isPhoneLayout() ? { scale: 1, tv: false, padH: 16, padTop: topInset + 12, padBottom: 40 } : getWideLayout();
  const px = (value: number) => Math.round(value * scale);
  const { history, actions } = useSettings();
  const connection = useConnection();
  const { connect, updateShowPorts } = connection.actions;

  const [showEditNickname, setShowEditNickname] = useState(false);
  const [editingConnection, setEditingConnection] = useState<ConnectionHistory | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [connectionToRemove, setConnectionToRemove] = useState<string | null>(null);
  const [isPingingHost, setIsPingingHost] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);
  const [errorModal, setErrorModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    title: '',
    message: '',
  });

  const sortedHistory = useMemo(() => {
    return [...history].sort((a, b) => new Date(b.lastUsed).getTime() - new Date(a.lastUsed).getTime());
  }, [history]);

  const handleRemoveFromHistory = useCallback((id: string) => {
    setConnectionToRemove(id);
    setShowRemoveConfirm(true);
  }, []);

  const confirmRemoveFromHistory = useCallback(async () => {
    if (!connectionToRemove) return;

    try {
      LayoutAnimation.configureNext(LayoutAnimation.create(220, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
      await actions.removeFromHistory(connectionToRemove);
      setShowRemoveConfirm(false);
      setConnectionToRemove(null);
    } catch (error) {
      ErrorLogger.error('Failed to remove connection from history', 'ConnectionHistoryScreen', error instanceof Error ? error : new Error(String(error)));
    }
  }, [connectionToRemove, actions]);

  const cancelRemoveFromHistory = () => {
    setShowRemoveConfirm(false);
    setConnectionToRemove(null);
  };

  const handleClearAllHistory = () => {
    setShowClearAllConfirm(true);
  };

  const confirmClearAllHistory = useCallback(async () => {
    try {
      await actions.clearHistory();
      setShowClearAllConfirm(false);
    } catch (error) {
      ErrorLogger.error('Failed to clear connection history', 'ConnectionHistoryScreen', error instanceof Error ? error : new Error(String(error)));
    }
  }, [actions]);

  const cancelClearAllHistory = () => {
    setShowClearAllConfirm(false);
  };

  const handleEditNickname = (item: ConnectionHistory) => {
    setEditingConnection(item);
    setShowEditNickname(true);
  };

  const handleNicknameSaved = useCallback(async () => {
    await actions.refreshHistory();
    setShowEditNickname(false);
    setEditingConnection(null);
  }, [actions]);

  const handleEditError = (error: string) => {
    setErrorModal({
      visible: true,
      title: 'Error',
      message: `Failed to update nickname: ${error}`,
    });
  };

  const handleCloseEditModal = () => {
    setShowEditNickname(false);
    setEditingConnection(null);
  };

  const handleConnect = async (item: ConnectionHistory) => {
    setRowError(null);
    try {
      // Validate host from history
      const hostValidation = ValidationService.validateHost(item.host);
      if (!hostValidation.isValid) {
        ErrorLogger.warn('Invalid host in history item', 'ConnectionHistoryScreen', new Error(hostValidation.error || 'Unknown validation error'));
        setRowError({ id: item.id, message: 'This saved address is not valid anymore.' });
        return;
      }

      // Update UI with history item data
      const sanitizedHost = hostValidation.sanitizedValue as string;

      // Validate and update interface ports from stored history
      let validatedShowPorts;

      if (item.showPorts) {
        const showPortsValidation = ValidationService.validateShowPorts(item.showPorts);
        if (!showPortsValidation.isValid) {
          ErrorLogger.warn('History item has invalid show ports, using defaults', 'ConnectionHistoryScreen', new Error(`Invalid ports: ${JSON.stringify(item.showPorts)}`));
          validatedShowPorts = configService.getDefaultShowPorts();
        } else {
          validatedShowPorts = showPortsValidation.sanitizedValue;
        }
      } else {
        // Use default ports if none stored
        validatedShowPorts = configService.getDefaultShowPorts();
      }

      // Ping host to check if it's reachable
      setIsPingingHost(item.id);
      try {
        const pingResult = await interfacePingService.pingHost(sanitizedHost);

        if (!pingResult.isReachable) {
          setIsPingingHost(null);
          setRowError({ id: item.id, message: "Can't reach this computer. Make sure FreeShow is open and you're on the same Wi-Fi." });
          return;
        }
      } catch (error) {
        setIsPingingHost(null);
        throw error;
      }

      ErrorLogger.info('Attempting connection from history with validated inputs', 'ConnectionHistoryScreen', new Error(`Host: ${sanitizedHost}, Ports: ${JSON.stringify(validatedShowPorts)}`));

      const defaultPort = configService.getNetworkConfig().defaultPort;
      const connected = await connect(sanitizedHost, defaultPort, item.nickname);
      setIsPingingHost(null);
      if (!connected) setRowError({ id: item.id, message: "Couldn't connect. Check that FreeShow is open on that computer." });

      if (connected) {
        // Update show ports after successful connection
        try {
          await updateShowPorts(validatedShowPorts);
          // Navigate to Interface screen using the correct nested navigation
          navigation.navigate('Main', { screen: 'Interface' });
        } catch (error) {
          ErrorLogger.error('Failed to update show ports after connection', 'ConnectionHistoryScreen', error instanceof Error ? error : new Error(String(error)));
          // Still navigate even if port update fails
          navigation.navigate('Main', { screen: 'Interface' });
        }
      }
    } catch (error) {
      setIsPingingHost(null);
      ErrorLogger.error('History connection failed', 'ConnectionHistoryScreen', error instanceof Error ? error : new Error(String(error)));
      setRowError({ id: item.id, message: "Couldn't connect. Try again in a moment." });
    }
  };

  const renderRow = (item: ConnectionHistory) => {
    const pinging = isPingingHost === item.id;
    const error = rowError?.id === item.id ? rowError.message : null;
    const name = item.nickname || item.host;
    const lastUsed = new Date(item.lastUsed);
    const main = (
      <>
        <View style={{ width: px(56), alignItems: 'flex-start', justifyContent: 'center' }}>
          <DeviceIcon kind={deviceKind(name)} size={px(44)} />
        </View>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={{ fontSize: px(17), fontWeight: 'bold', color: tokens.color.ink }}>{name}</Text>
          {!!item.nickname && item.nickname !== item.host && <Text style={{ fontSize: px(13), color: tokens.color.inkDim, marginTop: 2 }}>{item.host}</Text>}
          <Text style={{ fontSize: px(13), color: tokens.color.inkDim, marginTop: 2 }}>
            {lastUsed.toLocaleDateString()} {lastUsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          {!!item.showPorts && <Text style={{ fontSize: px(12), color: tokens.color.inkFaint, marginTop: 2 }}>{portsLine(item.showPorts)}</Text>}
          {!!error && <Text style={{ fontSize: px(13), color: tokens.color.danger, marginTop: 4 }}>{error}</Text>}
        </View>
      </>
    );
    const mainStyle = {
      flex: 1,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      minHeight: px(72),
      paddingVertical: px(12),
      paddingHorizontal: tv ? px(16) : 0,
      ...(tv && { borderRadius: px(tokens.radius.card), backgroundColor: tokens.color.surface }),
    };
    const actions = pinging ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <ActivityIndicator size="small" color={tokens.color.accent} />
        <Text style={{ fontSize: px(14), color: tokens.color.inkDim }}>Connecting</Text>
      </View>
    ) : error ? (
      <PillButton label="Try again" kind="primary" onPress={() => handleConnect(item)} />
    ) : (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton onPress={() => handleEditNickname(item)} label="Rename" tv={tv} scale={scale}>
          <PencilSimple size={px(20)} color={tokens.color.ink} weight="bold" />
        </IconButton>
        <IconButton onPress={() => handleRemoveFromHistory(item.id)} label="Remove" tv={tv} scale={scale}>
          <Trash size={px(20)} color={tokens.color.danger} weight="bold" />
        </IconButton>
      </View>
    );
    return (
      <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: tv ? 10 : 0, paddingHorizontal: tv ? 0 : px(16), opacity: pinging ? 0.6 : 1 }}>
        {tv ? (
          <TVFocusable onPress={() => handleConnect(item)} disabled={pinging} focusRadius={px(tokens.radius.card)} style={mainStyle} containerStyle={{ flex: 1 }}>
            {main}
          </TVFocusable>
        ) : (
          <PressScale style={mainStyle} onPress={() => handleConnect(item)} disabled={pinging} accessibilityRole="button" accessibilityLabel={name}>
            {main}
          </PressScale>
        )}
        {actions}
      </View>
    );
  };

  const group = (children: React.ReactNode[]) => (
    <View style={tv ? { gap: 10 } : { borderRadius: px(tokens.radius.card), backgroundColor: tokens.color.surface, overflow: 'hidden' }}>
      {children.map((child, index) => (
        <React.Fragment key={index}>
          {!tv && index > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tokens.color.line, marginHorizontal: 16 }} />}
          {child}
        </React.Fragment>
      ))}
    </View>
  );

  const clearAllLabel = 'Clear all history';
  const clearAll = tv ? (
    <TVFocusable onPress={handleClearAllHistory} focusRadius={px(tokens.radius.card)} style={{ minHeight: px(64), borderRadius: px(tokens.radius.card), backgroundColor: tokens.color.surface, justifyContent: 'center', paddingHorizontal: px(16) }}>
      <Text style={{ fontSize: px(16), fontWeight: 'bold', color: tokens.color.danger }}>{clearAllLabel}</Text>
    </TVFocusable>
  ) : (
    <PressScale onPress={handleClearAllHistory} style={{ minHeight: px(64), justifyContent: 'center', paddingHorizontal: px(16) }} accessibilityRole="button">
      <Text style={{ fontSize: px(16), fontWeight: 'bold', color: tokens.color.danger }}>{clearAllLabel}</Text>
    </PressScale>
  );

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: padH, paddingTop: padTop, paddingBottom: padBottom, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconButton onPress={() => navigation.goBack()} label="Back" tv={tv} scale={scale}>
            <CaretLeft size={px(22)} color={tokens.color.ink} weight="bold" />
          </IconButton>
          <View style={{ flex: 1 }}>
            <ScreenTitle title="Saved computers" scale={scale} tv={tv} />
          </View>
        </View>

        {history.length > 0 ? (
          <View style={{ gap: px(22) }}>
            {group(sortedHistory.map(renderRow))}
            {group([clearAll])}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <StateView icon={ClockCounterClockwise} title="No saved computers yet" body="Computers you connect to will show up here." />
          </View>
        )}
      </ScrollView>

      <EditNicknameModal connection={editingConnection} visible={showEditNickname} onClose={handleCloseEditModal} onSaved={handleNicknameSaved} onError={handleEditError} />

      <ConfirmationModal
        visible={showRemoveConfirm}
        title="Remove computer"
        message="Remove this computer from your saved list?"
        confirmText="Remove"
        cancelText="Cancel"
        confirmStyle="destructive"
        icon="trash-outline"
        onConfirm={confirmRemoveFromHistory}
        onCancel={cancelRemoveFromHistory}
      />

      <ConfirmationModal
        visible={showClearAllConfirm}
        title="Clear all history"
        message="Remove every saved computer? This cannot be undone."
        confirmText="Clear all"
        cancelText="Cancel"
        confirmStyle="destructive"
        icon="warning-outline"
        onConfirm={confirmClearAllHistory}
        onCancel={cancelClearAllHistory}
      />

      <ErrorModal visible={errorModal.visible} title={errorModal.title} message={errorModal.message} onClose={() => setErrorModal({ visible: false, title: '', message: '' })} />
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.ground },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 80 },
});

export default ConnectionHistoryScreen;
