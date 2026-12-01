import * as Clipboard from 'expo-clipboard'
import * as ScreenOrientation from 'expo-screen-orientation'
import {
  ArrowClockwise,
  ArrowsIn,
  ArrowsOut,
  ArrowSquareOut,
  DeviceMobile,
  Info,
  MagnifyingGlass,
  WifiSlash,
  X
} from 'phosphor-react-native'
import React, { useEffect, useRef, useState } from 'react'
import {
  Animated,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'
import ErrorModal from '../components/ErrorModal'
import APIScreen from './APIScreen'
import ShowSwitcher from '../components/ShowSwitcher'
import TVFocusable from '../components/TVFocusable'
import PressScale from '../components/PressScale'
import StateView from '../components/StateView'
import { configService } from '../config/AppConfig'
import { useConnection } from '../contexts'
import { ErrorLogger } from '../services/ErrorLogger'
import { tokens } from '../theme/tokens'
import { ShowOption } from '../types'
import { getDeviceType } from "../utils/navigationUtils"
import { apiCategories } from '../services/api/apiSchema'

interface WebViewScreenProps {
  navigation: any;
  route: any;
}

type LoadStatus = 'loading' | 'ready' | 'error'

// A page that has not reached 50% after this long is treated as unreachable.
const LOAD_TIMEOUT_MS = 20000

const stripSlash = (u?: string) => (u || '').replace(/\/+$/, '')

const IconButton: React.FC<{ onPress: () => void; onLongPress?: () => void; label: string; children: React.ReactNode }> = ({
  onPress,
  onLongPress,
  label,
  children
}) => {
  const button = (
    <PressScale
      style={styles.iconButton}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {children}
    </PressScale>
  )
  if (getDeviceType().isTV) {
    return (
      <TVFocusable onPress={onPress} onLongPress={onLongPress} focusRadius={tokens.radius.pill}>
        <Pressable style={styles.iconButton} onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={label}>
          {children}
        </Pressable>
      </TVFocusable>
    )
  }
  return button
}

const WebViewScreen: React.FC<WebViewScreenProps> = ({ navigation, route }) => {
  const { url, title, showId, initialFullscreen = false } = route.params || {};
  const { state } = useConnection();
  const { connectionHost, currentShowPorts } = state;
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  // Interfaces stay mounted once opened, so switching back is instant.
  const [visited, setVisited] = useState<string[]>(url ? [url] : []);
  const loadedRef = useRef(new Set<string>());
  const progressRef = useRef(0);
  const [isFullScreen, setIsFullScreen] = useState(initialFullscreen);
  const [currentOrientation, setCurrentOrientation] = useState<ScreenOrientation.Orientation>(ScreenOrientation.Orientation.PORTRAIT_UP);
  const isTV = getDeviceType().isTV;
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorModal, setErrorModal] = useState<{ visible: boolean, title: string, message: string }>({
    visible: false,
    title: '',
    message: ''
  });

  const [lastTap, setLastTap] = useState<number | null>(null);
  const [showCornerFeedback, setShowCornerFeedback] = useState(false);
  const [showFullscreenHint, setShowFullscreenHint] = useState(false);
  const DOUBLE_TAP_DELAY = configService.getNetworkConfig().doubleTapDelay;

  useEffect(() => {
    ScreenOrientation.getOrientationAsync().then(setCurrentOrientation);

    const subscription = ScreenOrientation.addOrientationChangeListener((event) => {
      setCurrentOrientation(event.orientationInfo.orientation);
    });

    return () => {
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (isFullScreen) {
      setShowFullscreenHint(true);
      const timer = setTimeout(() => {
        setShowFullscreenHint(false);
      }, configService.getNetworkConfig().fullscreenHintDuration);

      return () => clearTimeout(timer);
    }
  }, [isFullScreen]);

  // Every new page or retry starts a fresh load, and a watchdog guarantees the overlay goes away.
  useEffect(() => {
    if (showId === 'api' || !url) return;
    setVisited(v => (v.includes(url) ? v : [...v, url]));
    if (loadedRef.current.has(url)) {
      setStatus('ready');
      return;
    }
    progressRef.current = 0;
    setStatus('loading');
    setErrorMessage('');
    const timer = setTimeout(() => {
      setStatus(prev => {
        if (prev !== 'loading') return prev;
        if (progressRef.current >= 0.5) return 'ready';
        setErrorMessage('FreeShow is taking too long to answer. It may be busy or on another network.');
        return 'error';
      });
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [url, showId, attempt]);

  // Loading overlay: shown immediately, fades out quickly when the page is ready.
  const overlay = useRef(new Animated.Value(1)).current;
  const [overlayMounted, setOverlayMounted] = useState(true);

  useEffect(() => {
    if (status === 'loading') {
      overlay.setValue(1);
      setOverlayMounted(true);
      return;
    }
    Animated.timing(overlay, { toValue: 0, duration: 120, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setOverlayMounted(false);
    });
  }, [status, overlay]);

  // Once the page in front is ready, warm up the other interfaces one at a time so the switcher is instant.
  useEffect(() => {
    if (status !== 'ready' || !connectionHost || !currentShowPorts) return;
    const others = (['remote', 'stage', 'control', 'output'] as const)
      .map(id => currentShowPorts[id])
      .filter(port => port > 0)
      .map(port => `http://${connectionHost}:${port}`);
    const timers = others.map((pageUrl, i) =>
      setTimeout(() => setVisited(v => (v.includes(pageUrl) ? v : [...v, pageUrl])), 800 + i * 1500)
    );
    return () => timers.forEach(clearTimeout);
  }, [status, connectionHost, currentShowPorts]);

  const handleRetry = () => setAttempt(a => a + 1);

  const handleToggleFullScreen = () => {
    setIsFullScreen(!isFullScreen);
  };

  const handleClose = () => {
    ScreenOrientation.unlockAsync().catch(() => undefined);
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main');
  };

  const fail = (message: string) => {
    setErrorMessage(message);
    setStatus('error');
  };

  const handleReady = (pageUrl: string) => {
    loadedRef.current.add(pageUrl);
    if (pageUrl === url) setStatus(prev => (prev === 'error' ? prev : 'ready'));
  };

  const handleRotateScreen = async () => {
    try {
      const isLandscape = currentOrientation === ScreenOrientation.Orientation.LANDSCAPE_LEFT ||
        currentOrientation === ScreenOrientation.Orientation.LANDSCAPE_RIGHT;

      if (isLandscape) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE_LEFT);
      }
    } catch (error) {
      ErrorLogger.error('Failed to rotate screen', 'WebViewScreen', error instanceof Error ? error : new Error(String(error)));
      setErrorModal({
        visible: true,
        title: 'Error',
        message: 'Failed to rotate screen'
      });
    }
  };

  const handleCornerDoubleTap = () => {
    if (!isFullScreen) return;

    const now = Date.now();

    setShowCornerFeedback(true);
    setTimeout(() => setShowCornerFeedback(false), configService.getNetworkConfig().cornerFeedbackDuration);

    if (lastTap && (now - lastTap) < DOUBLE_TAP_DELAY) {
      setIsFullScreen(false);
      setLastTap(null);
    } else {
      setLastTap(now);
    }
  };

  const handleOpenInBrowser = async () => {
    if (!url) {
      setErrorModal({ visible: true, title: 'Error', message: 'No URL available to open' });
      return;
    }

    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        throw new Error('URL not supported');
      }
      await Linking.openURL(url);
    } catch (err) {
      ErrorLogger.error('Failed to open URL in browser', 'WebViewScreen', err instanceof Error ? err : new Error(String(err)));
      setErrorModal({ visible: true, title: 'Error', message: 'Failed to open in browser' });
    }
  };

  const handleCopyUrl = async () => {
    if (!url) {
      setErrorModal({ visible: true, title: 'Error', message: 'No URL available to copy' });
      return;
    }

    try {
      await Clipboard.setStringAsync(url);
      setErrorModal({ visible: true, title: 'Copied', message: 'URL copied to clipboard' });
    } catch (err) {
      ErrorLogger.error('Failed to copy URL', 'WebViewScreen', err instanceof Error ? err : new Error(String(err)));
      setErrorModal({ visible: true, title: 'Error', message: 'Failed to copy URL to clipboard' });
    }
  };

  const handleShowSelect = (show: ShowOption) => {
    if (show.id === 'api') {
      navigation.setParams({ url: undefined, title: 'API', showId: 'api' });
      return;
    }

    if (!connectionHost) {
      setErrorModal({
        visible: true,
        title: 'Error',
        message: 'No connection host available'
      });
      return;
    }

    navigation.setParams({
      url: `http://${connectionHost}:${show.port}`,
      title: show.title,
      showId: show.id,
    });
  };

  const isLandscape = currentOrientation === ScreenOrientation.Orientation.LANDSCAPE_LEFT ||
    currentOrientation === ScreenOrientation.Orientation.LANDSCAPE_RIGHT;
  const isApi = showId === 'api';

  return (
    <SafeAreaView style={styles.container}>
      {!isFullScreen && (
        <View style={styles.header}>
          <IconButton onPress={handleClose} label="Close">
            <X size={20} weight="bold" color={tokens.color.ink} />
          </IconButton>

          {connectionHost && showId ? (
            <ShowSwitcher
              currentTitle={title}
              currentShowId={showId}
              connectionHost={connectionHost}
              showPorts={currentShowPorts || undefined}
              onShowSelect={handleShowSelect}
            />
          ) : (
            <View style={styles.titleSlot}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
            </View>
          )}

          {!isApi && (
            <IconButton onPress={handleRetry} label="Reload">
              <ArrowClockwise size={20} weight="bold" color={tokens.color.ink} />
            </IconButton>
          )}

          {!isApi && !isTV && (
            <IconButton onPress={handleOpenInBrowser} onLongPress={handleCopyUrl} label="Open in browser">
              <ArrowSquareOut size={20} weight="bold" color={tokens.color.ink} />
            </IconButton>
          )}

          {showId === 'output' && (
            <IconButton onPress={handleRotateScreen} label="Rotate screen">
              <DeviceMobile size={20} weight="bold" color={tokens.color.ink} style={isLandscape ? undefined : { transform: [{ rotate: '90deg' }] }} />
            </IconButton>
          )}

          {isApi && (
            <IconButton onPress={() => setShowSearch(true)} label="Search commands">
              <MagnifyingGlass size={20} weight="bold" color={tokens.color.ink} />
            </IconButton>
          )}

          {!isTV && (
            <IconButton onPress={handleToggleFullScreen} label="Fullscreen">
              {isFullScreen
                ? <ArrowsIn size={20} weight="bold" color={tokens.color.ink} />
                : <ArrowsOut size={20} weight="bold" color={tokens.color.ink} />}
            </IconButton>
          )}
        </View>
      )}

      <View style={styles.webViewContainer}>
        {isApi ? (
          <APIScreen navigation={navigation} route={{ params: { title: 'API', showId: 'api' } }} embedded />
        ) : (
          <>
            {visited.map(pageUrl => (
            <WebView
              key={`${pageUrl}-${pageUrl === url ? attempt : 0}`}
              source={{ uri: pageUrl }}
              style={[styles.webView, pageUrl !== url && styles.webViewHidden]}
              onLoadProgress={e => {
                if (pageUrl === url) progressRef.current = e.nativeEvent.progress;
                if (e.nativeEvent.progress >= 0.9) handleReady(pageUrl);
              }}
              onLoadEnd={() => handleReady(pageUrl)}
              onError={e => {
                const d = (e.nativeEvent.description || '').toLowerCase();
                if (pageUrl === url) fail(/timed out|timeout/.test(d)
                  ? 'FreeShow is taking too long to answer. It may be busy or on another network.'
                  : "Make sure FreeShow is open on your computer and you're on the same Wi-Fi.");
              }}
              onHttpError={e => {
                if (pageUrl === url && stripSlash(e.nativeEvent.url) === stripSlash(url)) {
                  fail(e.nativeEvent.statusCode === 404
                    ? 'This page is not available. Check that the interface is turned on in FreeShow.'
                    : 'FreeShow ran into a problem loading this page. Try again in a moment.');
                }
              }}
              startInLoadingState={false}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              allowsInlineMediaPlayback={true}
              mediaPlaybackRequiresUserAction={false}
              mixedContentMode="always"
              allowsFullscreenVideo={true}
            />
            ))}

            {overlayMounted && status !== 'error' && (
              <Animated.View style={[styles.overlay, { opacity: overlay }]} pointerEvents="none">
                <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
                <Text style={styles.overlayText}>Loading {title}</Text>
              </Animated.View>
            )}

            {status === 'error' && (
              <View style={styles.overlay}>
                <StateView
                  icon={WifiSlash}
                  title={`Can't reach ${title}`}
                  body={errorMessage || "Make sure FreeShow is open on your computer and you're on the same Wi-Fi."}
                  actionLabel="Try again"
                  onAction={handleRetry}
                  secondaryLabel="Back"
                  onSecondary={handleClose}
                />
              </View>
            )}
          </>
        )}
      </View>

      {isApi && (
        <Modal
          visible={showSearch}
          animationType="fade"
          transparent
          onRequestClose={() => setShowSearch(false)}
        >
          <Pressable style={styles.searchBackdrop} onPress={() => setShowSearch(false)}>
            <Pressable style={styles.searchPanel}>
              <Text style={styles.searchTitle}>Search commands</Text>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search by name or id"
                placeholderTextColor={tokens.color.inkFaint}
                style={styles.searchInput}
                autoFocus
              />
              <ScrollView style={styles.searchResults}>
                {apiCategories.flatMap(cat => (
                  cat.commands
                    .filter(cmd =>
                      searchQuery.trim().length > 0 && (
                        cmd.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        cmd.id.toLowerCase().includes(searchQuery.toLowerCase())
                      )
                    )
                    .map(cmd => ({ cat, cmd }))
                )).slice(0, 30).map(({ cat, cmd }) => (
                  <Pressable
                    key={`${cat.id}-${cmd.id}`}
                    style={styles.searchRow}
                    onPress={() => {
                      setShowSearch(false)
                      setSearchQuery('')
                      navigation.navigate('APICategory', { categoryId: cat.id, highlightCommandId: cmd.id })
                    }}
                  >
                    <Text style={styles.searchRowTitle}>{cmd.label}</Text>
                    <Text style={styles.searchRowSub}>{cat.label} - {cmd.id}</Text>
                  </Pressable>
                ))}
                {searchQuery.trim().length > 0 && apiCategories.every(cat => cat.commands.every(cmd => !cmd.label.toLowerCase().includes(searchQuery.toLowerCase()) && !cmd.id.toLowerCase().includes(searchQuery.toLowerCase()))) && (
                  <Text style={styles.searchEmpty}>No results</Text>
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      <ErrorModal
        visible={errorModal.visible}
        title={errorModal.title}
        message={errorModal.message}
        onClose={() => setErrorModal({ visible: false, title: '', message: '' })}
      />

      {isFullScreen && showFullscreenHint && (
        <Pressable style={styles.fullscreenHint} onPress={() => setShowFullscreenHint(false)}>
          <View style={styles.hintContainer}>
            <Info size={20} weight="fill" color={tokens.color.ink} />
            <Text style={styles.hintText}>Double-tap any corner to exit fullscreen</Text>
          </View>
        </Pressable>
      )}

      {isFullScreen && (
        <>
          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.cornerTapArea, showCornerFeedback && styles.cornerTapAreaActive]} />
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.cornerTapArea, styles.cornerTapAreaTopRight, showCornerFeedback && styles.cornerTapAreaActive]} />
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.cornerTapArea, styles.cornerTapAreaBottomLeft, showCornerFeedback && styles.cornerTapAreaActive]} />
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={handleCornerDoubleTap}>
            <View style={[styles.cornerTapArea, styles.cornerTapAreaBottomRight, showCornerFeedback && styles.cornerTapAreaActive]} />
          </TouchableWithoutFeedback>
        </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.ground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: tokens.color.ground,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSlot: { flex: 1, minWidth: 0, paddingHorizontal: 8 },
  title: { fontSize: 16, fontWeight: '800', color: tokens.color.ink },
  webViewContainer: { flex: 1, backgroundColor: tokens.color.ground },
  webView: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: tokens.color.ground },
  webViewHidden: { opacity: 0, zIndex: -1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: tokens.color.ground,
    zIndex: 1,
  },
  logo: { width: 72, height: 72, marginBottom: 16 },
  overlayText: { fontSize: 16, color: tokens.color.inkDim, textAlign: 'center', maxWidth: 360 },
  searchBackdrop: { flex: 1, backgroundColor: 'rgba(5,2,13,0.7)' },
  searchPanel: {
    marginTop: 80,
    marginHorizontal: 16,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    padding: 16,
    borderRadius: tokens.radius.panel,
    backgroundColor: tokens.color.surface,
  },
  searchTitle: { fontSize: 18, fontWeight: '800', color: tokens.color.ink, marginBottom: 12, paddingHorizontal: 4 },
  searchInput: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
    color: tokens.color.ink,
    fontSize: 16,
  },
  searchResults: { maxHeight: 320, marginTop: 12 },
  searchRow: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: tokens.radius.card,
    backgroundColor: tokens.color.surface2,
    marginBottom: 8,
  },
  searchRowTitle: { color: tokens.color.ink, fontWeight: '700', fontSize: 15 },
  searchRowSub: { color: tokens.color.inkDim, fontSize: 13, marginTop: 2 },
  searchEmpty: { color: tokens.color.inkDim, textAlign: 'center', paddingVertical: 12 },
  cornerTapArea: {
    position: 'absolute',
    width: 60,
    height: 60,
    top: 0,
    left: 0,
    backgroundColor: 'transparent',
    zIndex: 9999,
  },
  cornerTapAreaTopRight: { top: 0, right: 0, left: 'auto' },
  cornerTapAreaBottomLeft: { bottom: 0, top: 'auto', left: 0 },
  cornerTapAreaBottomRight: { bottom: 0, right: 0, top: 'auto', left: 'auto' },
  cornerTapAreaActive: { backgroundColor: tokens.color.surface2, borderRadius: 8 },
  fullscreenHint: {
    position: 'absolute',
    top: 40,
    left: 20,
    right: 20,
    zIndex: 10000,
    alignItems: 'center',
  },
  hintContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
  },
  hintText: { color: tokens.color.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
});

export default WebViewScreen;
