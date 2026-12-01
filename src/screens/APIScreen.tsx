import { ArrowsIn, ArrowsOut, CaretRight, Code, Gear, Info, Lightning, WifiSlash, X } from 'phosphor-react-native'
import React, { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { io, Socket } from 'socket.io-client'
import ErrorModal from '../components/ErrorModal'
import PressScale from '../components/PressScale'
import ShowSwitcher from '../components/ShowSwitcher'
import StateView from '../components/StateView'
import { configService } from '../config/AppConfig'
import { useConnection } from '../contexts'
import { ErrorLogger } from '../services/ErrorLogger'
import { tokens } from '../theme/tokens'
import TVFocusable from '../components/TVFocusable'
import { ShowOption } from '../types'
import { getDeviceType } from '../utils/navigationUtils'
import { useApiFavorites } from '../hooks/useApiFavorites'
import { apiCategories, findCommandById } from '../services/api/apiSchema'
import APICommandModal from '../components/api/APICommandModal'
import CustomCommandModal from '../components/api/CustomCommandModal'
import { buildSendArgsFromFavorite } from '../services/api/favoriteUtils'
import ConfirmRunModal from '../components/api/ConfirmRunModal'

interface APIScreenProps {
  route: {
    params?: {
      title?: string;
      showId?: string;
    };
  };
  navigation: any;
  embedded?: boolean;
}

const APIScreen: React.FC<APIScreenProps> = ({ route, navigation, embedded = false }) => {
  const { state } = useConnection();
  const { connectionHost, isConnected, currentShowPorts } = state;
  const { title = 'FreeShow Remote' } = route.params || {};
  const deviceType = getDeviceType();
  const isTV = deviceType.isTV;
  const topInset = useSafeAreaInsets().top;

  const [socketConnected, setSocketConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  
  const [showCustom, setShowCustom] = useState(false);
  const [activeCommandId, setActiveCommandId] = useState<string | null>(null);
  const [confirmCommandId, setConfirmCommandId] = useState<string | null>(null);
  
  const [lastTap, setLastTap] = useState<number | null>(null);
  const [showCornerFeedback, setShowCornerFeedback] = useState(false);
  const [showFullscreenHint, setShowFullscreenHint] = useState(false);
  const DOUBLE_TAP_DELAY = configService.getNetworkConfig().doubleTapDelay;
  
  const socketRef = useRef<Socket | null>(null);
  const connectionErrorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasShownErrorRef = useRef<boolean>(false);
  const [connectFailed, setConnectFailed] = useState(false);
  const [errorModal, setErrorModal] = useState<{visible: boolean, title: string, message: string, onRetry?: () => void}>({
    visible: false,
    title: '',
    message: '',
    onRetry: undefined
  });

  useEffect(() => {
    if (isConnected && connectionHost) {
      connectWebSocket();
    } else {
      disconnectWebSocket();
    }

    return () => {
      disconnectWebSocket();
    };
  }, [isConnected, connectionHost]);

  useEffect(() => {
    if (isFullScreen) {
      setShowFullscreenHint(true);
      const timer = setTimeout(() => {
        setShowFullscreenHint(false);
      }, configService.getNetworkConfig().fullscreenHintDuration);
      
      return () => clearTimeout(timer);
    }
  }, [isFullScreen]);

  const handleShowSelect = (show: ShowOption) => {
    navigation.replace('WebView', {
      title: show.title,
      url: `http://${connectionHost}:${show.port}`,
      showId: show.id,
    });
  };

  const isApiAvailable = currentShowPorts?.api && currentShowPorts.api > 0;

  const handleToggleFullScreen = () => {
    setIsFullScreen(!isFullScreen);
  };

  const handleClose = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main');
  };

  const handleCornerDoubleTap = () => {
    if (!isFullScreen) return;

    const now = Date.now();
    
    setShowCornerFeedback(true);
    setTimeout(() => setShowCornerFeedback(false), configService.getNetworkConfig().cornerFeedbackDuration);

    if (lastTap && (now - lastTap) < DOUBLE_TAP_DELAY) {
      // Double tap detected - exit fullscreen
      setIsFullScreen(false);
      setLastTap(null);
    } else {
      setLastTap(now);
    }
  };

  const connectWebSocket = async () => {
    if (!connectionHost) return;

    if (!isApiAvailable) {
      ErrorLogger.info('API not available - interface-only mode', 'APIScreen');
      setSocketConnected(false);
      return;
    }

    try {
      hasShownErrorRef.current = false;
      ErrorLogger.info('Connecting to FreeShow WebSocket API', 'APIScreen');

      if (connectionErrorTimeoutRef.current) {
        clearTimeout(connectionErrorTimeoutRef.current);
      }

      if (socketRef.current) {
        socketRef.current.disconnect();
      }

      const socketUrl = `http://${connectionHost}:${currentShowPorts.api}`;
      socketRef.current = io(socketUrl, { 
        transports: ["websocket"],
        timeout: configService.getNetworkConfig().connectionTimeout,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });

      socketRef.current.on('connect', () => {
        ErrorLogger.info('FreeShow Remote connected successfully', 'APIScreen');
        setSocketConnected(true);
        setConnectFailed(false);
        
        if (connectionErrorTimeoutRef.current) {
          clearTimeout(connectionErrorTimeoutRef.current);
        }
        hasShownErrorRef.current = false;
      });

      socketRef.current.on('disconnect', (reason) => {
        ErrorLogger.info('FreeShow Remote disconnected', 'APIScreen', { reason });
        setSocketConnected(false);
      });

      socketRef.current.on('connect_error', (error) => {
        ErrorLogger.error('WebSocket connection error', 'APIScreen', error);

        if (!hasShownErrorRef.current) {
          connectionErrorTimeoutRef.current = setTimeout(() => {
            if (!socketConnected && !hasShownErrorRef.current) {
              hasShownErrorRef.current = true;
              setConnectFailed(true);
            }
          }, 3000);
        }
      });

    } catch (error) {
      ErrorLogger.error('Failed to setup WebSocket connection', 'APIScreen', error instanceof Error ? error : new Error(String(error)));
      if (!hasShownErrorRef.current) {
        hasShownErrorRef.current = true;
        setErrorModal({
          visible: true,
          title: 'Setup Failed',
          message: "Couldn't set up the connection. Try again in a moment."
        });
      }
    }
  };

  const disconnectWebSocket = () => {
    if (connectionErrorTimeoutRef.current) {
      clearTimeout(connectionErrorTimeoutRef.current);
    }
    
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setSocketConnected(false);
    hasShownErrorRef.current = false;
  };

  const sendApiCommand = async (action: string, data: any = {}, showAlert: boolean = true): Promise<void> => {
    if (!connectionHost || !socketRef.current || !socketRef.current.connected) {
      if (showAlert) {
        setErrorModal({
          visible: true,
          title: 'Error',
          message: 'Not connected to FreeShow'
        });
      }
      return;
    }

    try {
      setIsConnecting(true);
      const command = { action, ...data };
      ErrorLogger.debug('Sending API command', 'APIScreen', { command });
      socketRef.current.emit('data', JSON.stringify(command));
    } catch (error) {
      ErrorLogger.error('API command failed', 'APIScreen', error instanceof Error ? error : new Error(String(error)));
      if (showAlert) {
        setErrorModal({
          visible: true,
          title: 'Command Failed',
          message: `Failed to execute "${action}"`
        });
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const { favorites, removeFavorite } = useApiFavorites();

  const IconButton: React.FC<{ onPress: () => void; label: string; children: React.ReactNode }> = ({ onPress, label, children }) =>
    isTV ? (
      <TVFocusable onPress={onPress} focusRadius={22} style={styles.iconButton}>
        {children}
      </TVFocusable>
    ) : (
      <PressScale onPress={onPress} style={styles.iconButton} accessibilityRole="button" accessibilityLabel={label}>
        {children}
      </PressScale>
    );

  const renderHeader = (right?: React.ReactNode, onClose: () => void = handleClose) => (
    <View style={[styles.header, { paddingTop: isTV ? 24 : topInset + 12 }]}>
      <IconButton onPress={onClose} label="Close">
        <X size={22} color={tokens.color.ink} weight="bold" />
      </IconButton>
      <View style={{ flex: 1, marginHorizontal: 12 }}>
        {connectionHost && isConnected ? (
          <ShowSwitcher
            currentTitle={title}
            currentShowId="api"
            connectionHost={connectionHost}
            showPorts={currentShowPorts || undefined}
            onShowSelect={handleShowSelect}
          />
        ) : (
          <Text style={styles.title}>{title}</Text>
        )}
      </View>
      {right}
    </View>
  );

  const renderEmpty = (icon: React.ComponentProps<typeof StateView>['icon'], title: string, body: string, buttonLabel: string) => (
    <View style={styles.centerContainer}>
      <StateView icon={icon} title={title} body={body} actionLabel={buttonLabel} onAction={() => navigation.navigate('Connect')} />
    </View>
  );

  const Row: React.FC<{ icon: React.ReactNode; label: string; onPress: () => void; onLongPress?: () => void; disabled?: boolean; chevron?: boolean }> = ({ icon, label, onPress, onLongPress, disabled, chevron }) => {
    const content = (
      <>
        <View style={{ width: 32 }}>{icon}</View>
        <Text style={styles.rowLabel}>{label}</Text>
        {chevron && <CaretRight size={18} color={tokens.color.inkFaint} weight="bold" />}
      </>
    );
    return isTV ? (
      <TVFocusable onPress={onPress} onLongPress={onLongPress} disabled={disabled} focusRadius={tokens.radius.card} style={[styles.row, styles.rowTV]}>
        {content}
      </TVFocusable>
    ) : (
      <PressScale style={[styles.row, disabled && { opacity: 0.4 }]} onPress={onPress} onLongPress={onLongPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}>
        {content}
      </PressScale>
    );
  };

  const Group: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <View style={{ marginBottom: 22 }}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={isTV ? { gap: 10 } : styles.groupCard}>
        {React.Children.toArray(children).map((child, index) => (
          <React.Fragment key={index}>
            {!isTV && index > 0 && <View style={styles.divider} />}
            {child}
          </React.Fragment>
        ))}
      </View>
    </View>
  );

  if (!isConnected) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        {renderHeader(undefined, () => navigation.goBack())}
        {renderEmpty(WifiSlash, 'Not connected to FreeShow', 'Connect to your computer to use the API.', 'Go to Connect')}
      </SafeAreaView>
    );
  }

  if (!isApiAvailable) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        {renderHeader()}
        {renderEmpty(Gear, 'The API is switched off', 'Turn on the API in FreeShow, then reconnect.', 'Reconnect')}
      </SafeAreaView>
    );
  }

  if (connectFailed && !socketConnected) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        {renderHeader()}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <StateView
            icon={WifiSlash}
            title="Can't reach the API"
            body="Make sure FreeShow is open, its API is on, and you're on the same Wi-Fi."
            actionLabel="Try again"
            onAction={() => {
              hasShownErrorRef.current = false;
              setConnectFailed(false);
              connectWebSocket();
            }}
            secondaryLabel="Back"
            onSecondary={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      {!embedded && !isFullScreen &&
        renderHeader(
          <IconButton onPress={handleToggleFullScreen} label="Fullscreen">
            {isFullScreen ? <ArrowsIn size={20} color={tokens.color.ink} weight="bold" /> : <ArrowsOut size={20} color={tokens.color.ink} weight="bold" />}
          </IconButton>
        )}

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <Group label="Favorites">
          {favorites.length === 0 ? (
            <View style={styles.row}>
              <Text style={styles.rowLabelDim}>No favorites yet. Tap the star on any command to add it.</Text>
            </View>
          ) : (
            favorites.map((fav, idx) => {
              const handlePress = () => {
                if (fav.type === 'action' && (!fav.data || Object.keys(fav.data).length === 0) && fav.actionId.startsWith('get_')) {
                  setActiveCommandId(fav.actionId)
                  return
                }
                const args = buildSendArgsFromFavorite(fav)
                if (args) sendApiCommand(args.action, args.data || {}, false)
              }
              const isAction = fav.type === 'action'
              const label = isAction ? (findCommandById(fav.actionId)?.command.label || fav.actionId) : 'Custom'
              return (
                <Row
                  key={`${fav.id}-${idx}`}
                  icon={isAction ? <Lightning size={22} color={tokens.color.ink} /> : <Code size={22} color={tokens.color.ink} />}
                  label={label}
                  onPress={handlePress}
                  onLongPress={() => removeFavorite(fav.id)}
                />
              )
            })
          )}
        </Group>

        <Group label="Categories">
          {[
            ...apiCategories.map(cat => (
              <Row key={cat.id} icon={<Lightning size={22} color={tokens.color.inkDim} />} label={cat.label} onPress={() => navigation.navigate('APICategory', { categoryId: cat.id })} chevron />
            )),
            <Row key="custom" icon={<Code size={22} color={tokens.color.inkDim} />} label="Custom command" onPress={() => setShowCustom(true)} disabled={!socketConnected} chevron />,
          ]}
        </Group>
      </ScrollView>

      {isConnecting && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={tokens.color.accent} />
        </View>
      )}

      {activeCommandId && findCommandById(activeCommandId)?.command && (
        <APICommandModal
          visible={!!activeCommandId}
          onClose={() => setActiveCommandId(null)}
          command={findCommandById(activeCommandId)!.command}
          onSaved={() => {
            setActiveCommandId(null)
          }}
        />
      )}
      <CustomCommandModal visible={showCustom} onClose={() => setShowCustom(false)} onSaved={() => setShowCustom(false)} />

      <ConfirmRunModal
        visible={!!confirmCommandId}
        title={findCommandById(confirmCommandId || '')?.command.label || 'Run Command'}
        message={'Are you sure you want to run this command?'}
        onCancel={() => setConfirmCommandId(null)}
        onConfirm={async () => {
          if (confirmCommandId) {
            await sendApiCommand(confirmCommandId)
            setConfirmCommandId(null)
          }
        }}
      />

      <ErrorModal
        visible={errorModal.visible}
        title={errorModal.title}
        message={errorModal.message}
        buttonText={errorModal.onRetry ? 'Retry' : 'OK'}
        onClose={() => {
          if (errorModal.onRetry) {
            errorModal.onRetry();
          } else {
            setErrorModal({visible: false, title: '', message: ''});
          }
        }}
      />

      {!embedded && isFullScreen && showFullscreenHint && (
        <PressScale
          style={styles.fullscreenHint}
          onPress={() => setShowFullscreenHint(false)}
        >
          <View style={styles.hintContainer}>
            <Info size={20} color={tokens.color.ink} />
            <Text style={styles.hintText}>Double-tap any corner to exit fullscreen</Text>
          </View>
        </PressScale>
      )}

      {!embedded && isFullScreen && (
        <>
          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.corner, styles.topLeft, showCornerFeedback && styles.cornerFeedback]} />
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.corner, styles.topRight, showCornerFeedback && styles.cornerFeedback]} />
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.corner, styles.bottomLeft, showCornerFeedback && styles.cornerFeedback]} />
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.corner, styles.bottomRight, showCornerFeedback && styles.cornerFeedback]} />
          </TouchableWithoutFeedback>
        </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.ground },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: 'bold', color: tokens.color.ink },
  content: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  groupLabel: { fontSize: 15, fontWeight: 'bold', color: tokens.color.inkDim, marginHorizontal: 4, marginBottom: 10 },
  groupCard: { borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: tokens.color.line, marginHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, minHeight: 64 },
  rowTV: { borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface },
  rowLabel: { flex: 1, fontSize: 16, fontWeight: 'bold', color: tokens.color.ink, paddingRight: 8 },
  rowLabelDim: { flex: 1, fontSize: 14, lineHeight: 20, color: tokens.color.inkDim },
  loadingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.3)', justifyContent: 'center', alignItems: 'center' },
  fullscreenHint: { position: 'absolute', top: 40, left: 20, right: 20, zIndex: 1000 },
  hintContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: tokens.color.surface2, paddingHorizontal: 16, paddingVertical: 12, borderRadius: tokens.radius.card, gap: 8 },
  hintText: { color: tokens.color.ink, fontSize: 14, flex: 1 },
  corner: { position: 'absolute', width: 60, height: 60, backgroundColor: 'transparent', zIndex: 999 },
  topLeft: { top: 0, left: 0 },
  topRight: { top: 0, right: 0 },
  bottomLeft: { bottom: 0, left: 0 },
  bottomRight: { bottom: 0, right: 0 },
  cornerFeedback: { backgroundColor: tokens.color.accent + '30', borderRadius: 8 },
});

export default APIScreen;
