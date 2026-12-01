import './src/i18n';

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createNavigationContainerRef, DarkTheme, NavigationContainer } from '@react-navigation/native'
import { createStackNavigator } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import * as Updates from 'expo-updates'
import React, { useEffect, useRef, useState } from 'react'
import { Animated, Image, StyleSheet, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'

import APIScreen from './src/screens/APIScreen'
import APICategoryScreen from './src/screens/APICategoryScreen'
import ConnectScreen from './src/screens/ConnectScreen'
import InterfaceScreen from './src/screens/InterfaceScreen'
import WebViewScreen from './src/screens/WebViewScreen'

import * as QuickActions from 'expo-quick-actions'
import { ErrorBoundary } from './src/components/ErrorBoundary'
import FloatingTabBar from './src/components/FloatingTabBar'
import TvRail from './src/components/TvRail'
import { configService } from './src/config/AppConfig'
import { AppContextProvider } from './src/contexts'
import { useAutoConnectExpected } from './src/hooks/useAutoConnect'
import ConnectionHistoryScreen from './src/screens/ConnectionHistoryScreen'
import SettingsScreen from './src/screens/SettingsScreen'
import { ErrorLogger } from './src/services/ErrorLogger'
import { motion, useReducedMotion } from './src/theme/motion'
import { tokens } from './src/theme/tokens'
import { getDeviceType, isPhoneLayout } from "./src/utils/navigationUtils"

const Tab = createBottomTabNavigator();
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: 'https://7013ba6a75324fd1201daf8817b11394@o4510432524107776.ingest.us.sentry.io/4510446363607040',
  sendDefaultPii: true,
  enableLogs: true,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1,
  integrations: [Sentry.mobileReplayIntegration()],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});
const Stack = createStackNavigator();

const navigationRef = createNavigationContainerRef();

const InterfaceScreenComponent = (props: any) => (
  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('InterfaceScreen Error', 'App', error, { errorInfo })}>
    <InterfaceScreen {...props} />
  </ErrorBoundary>
);

const ConnectScreenWrapped = (props: any) => (
  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('ConnectScreen Error', 'App', error, { errorInfo })}>
    <ConnectScreen {...props} />
  </ErrorBoundary>
);

const SettingsScreenWrapped = (props: any) => (
  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('SettingsScreen Error', 'App', error, { errorInfo })}>
    <SettingsScreen {...props} />
  </ErrorBoundary>
);

/** Continues the native splash (logo on the wall colour) until the first real screen is ready, then cross-fades out. */
function SplashGate({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (reduced) {
      setGone(true);
      return;
    }
    Animated.timing(opacity, {
      toValue: 0,
      duration: motion.duration.base,
      easing: motion.easing.inOut,
      useNativeDriver: true,
    }).start(() => setGone(true));
  }, [ready, reduced, opacity]);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.wallDeep }}>
      {ready && children}
      {!gone && (
        <Animated.View
          pointerEvents={ready ? 'none' : 'auto'}
          style={[
            StyleSheet.absoluteFill,
            { opacity, backgroundColor: tokens.color.wallDeep, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <Image source={require('./assets/logo.png')} style={{ width: 200, height: 150 }} resizeMode="contain" />
        </Animated.View>
      )}
    </View>
  );
}

/** One screen of the tab set: stays mounted, cross-fades in and out. */
function TabPane({ active, children }: { active: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(active ? 1 : 0)).current;
  const [shown, setShown] = useState(active);

  useEffect(() => {
    if (active) setShown(true);
    if (reduced) {
      opacity.setValue(active ? 1 : 0);
      if (!active) setShown(false);
      return;
    }
    Animated.timing(opacity, {
      toValue: active ? 1 : 0,
      duration: motion.duration.fast,
      easing: active ? motion.easing.out : motion.easing.in,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !active) setShown(false);
    });
  }, [active, reduced, opacity]);

  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, { opacity, zIndex: active ? 1 : 0, display: shown ? 'flex' : 'none' }]}
    >
      {children}
    </Animated.View>
  );
}

const TabPanes = ({ currentRoute, navigation }: { currentRoute: string; navigation: any }) => (
  <View style={{ flex: 1 }}>
    <TabPane active={currentRoute === 'Interface'}>
      <InterfaceScreenComponent navigation={navigation} />
    </TabPane>
    <TabPane active={currentRoute === 'Connect'}>
      <ConnectScreenWrapped navigation={navigation} />
    </TabPane>
    <TabPane active={currentRoute === 'Settings'}>
      <SettingsScreenWrapped navigation={navigation} />
    </TabPane>
  </View>
);

const SIDEBAR_ROUTES = ['Interface', 'Connect', 'Settings'];
const EXTERNAL_ROUTES = ['WebView', 'APIScreen', 'ConnectionHistory', 'Main'];

function WideLayout() {
  const autoConnectExpected = useAutoConnectExpected();

  // The first screen is derived directly from the saved-connection check, so nothing flashes before it settles.
  const [selectedRoute, setCurrentRoute] = useState<string | null>(null);
  const currentRoute = selectedRoute ?? (autoConnectExpected ? 'Interface' : 'Connect');

  const handleNavigate = React.useCallback((route: string) => {
    setCurrentRoute(route);
  }, []);

  const navigateSafely = (routeName: string, params?: Record<string, any>) => {
    if (navigationRef.current?.navigate) {
      // Type assertion to bypass strict typing for dynamic navigation
      (navigationRef.current.navigate as (routeName: string, params?: Record<string, any>) => void)(routeName, params);
    } else {
      console.warn(`[WideLayout] No valid main navigation available for: ${routeName}`);
    }
  };

  const sidebarNavigation = React.useMemo(() => ({
    navigate: (routeName: string, params?: Record<string, any>) => {
      if (EXTERNAL_ROUTES.includes(routeName)) {
        navigateSafely(routeName, params);
      } else if (SIDEBAR_ROUTES.includes(routeName)) {
        handleNavigate(routeName);
      } else {
        console.warn(`[WideLayout] Unknown route: ${routeName}. Attempting to use main navigation.`);
        navigateSafely(routeName, params);
      }
    },
    addListener: (_event: string, _callback: () => void) => {
      // Screens remain mounted; listeners not used
      return () => {};
    },
    getParent: () => navigationRef.current || null,
  }), [handleNavigate]);

  return (
    <SplashGate ready={autoConnectExpected !== null}>
    <View style={{ flex: 1, backgroundColor: tokens.color.ground }}>
      <LinearGradient
        colors={[tokens.color.wallDeep, tokens.color.wallSlate, tokens.color.wallDeep]}
        locations={[0, 0.6, 1]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View style={{ flex: 1, flexDirection: 'row' }}>
          <TvRail currentRoute={currentRoute} onNavigate={handleNavigate} />

          <View style={{ flex: 1, paddingHorizontal: 48 }}>
            <View style={{ flex: 1, display: currentRoute === 'Interface' ? 'flex' : 'none' }}>
              <InterfaceScreenComponent navigation={sidebarNavigation} />
            </View>
            <View style={{ flex: 1, display: currentRoute === 'Connect' ? 'flex' : 'none' }}>
              <ConnectScreenWrapped navigation={sidebarNavigation} />
            </View>
            <View style={{ flex: 1, display: currentRoute === 'Settings' ? 'flex' : 'none' }}>
              <SettingsScreenWrapped navigation={sidebarNavigation} />
            </View>
          </View>
        </View>
    </View>
    </SplashGate>
  );
}

function PhoneLayout() {
  // Paint the window behind the system navigation bar so no white strip shows below the tab bar.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(tokens.color.wallDeep).catch(() => undefined);
  }, []);
  const autoConnectExpected = useAutoConnectExpected();

  // The first screen is derived directly from the saved-connection check, so nothing flashes before it settles.
  const [selectedRoute, setCurrentRoute] = useState<string | null>(null);
  const currentRoute = selectedRoute ?? (autoConnectExpected ? 'Interface' : 'Connect');

  const handleNavigate = React.useCallback((route: string) => {
    setCurrentRoute(route);
  }, []);

  const navigateSafelyPhone = (routeName: string, params?: Record<string, any>) => {
    if (navigationRef.current?.navigate) {
      (navigationRef.current.navigate as (routeName: string, params?: Record<string, any>) => void)(routeName, params);
    } else {
      console.warn(`[PhoneLayout] No valid main navigation available for: ${routeName}`);
    }
  };

  const phoneNavigation = React.useMemo(() => ({
    navigate: (routeName: string, params?: Record<string, any>) => {
      if (SIDEBAR_ROUTES.includes(routeName)) {
        handleNavigate(routeName);
      } else {
        navigateSafelyPhone(routeName, params);
      }
    },
    addListener: (_event: string, _callback: () => void) => {
      // Screens remain mounted; listeners not used
      return () => {};
    },
    getParent: () => navigationRef.current || null,
  }), [handleNavigate]);

  return (
    <SplashGate ready={autoConnectExpected !== null}>
    <View style={{ flex: 1, backgroundColor: tokens.color.ground }}>
      <LinearGradient
        colors={[tokens.color.wallDeep, tokens.color.wallSlate, tokens.color.wallDeep]}
        locations={[0, 0.62, 1]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      {/* Faint colour washes in the top corners, kept very low opacity */}
      <LinearGradient
        colors={['rgba(21,11,43,0.55)', 'rgba(21,11,43,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        pointerEvents="none"
        style={{ position: 'absolute', top: -150, left: -130, width: 380, height: 380, borderRadius: 190 }}
      />
      <LinearGradient
        colors={['rgba(42,10,46,0.50)', 'rgba(42,10,46,0)']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        pointerEvents="none"
        style={{ position: 'absolute', top: -150, right: -130, width: 380, height: 380, borderRadius: 190 }}
      />

      <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['left', 'right']}>
        <TabPanes currentRoute={currentRoute} navigation={phoneNavigation} />
      </SafeAreaView>

      <FloatingTabBar currentRoute={currentRoute} onNavigate={handleNavigate} />
    </View>
    </SplashGate>
  );
}

function FloatingNavLayout() {
  const autoConnectExpected = useAutoConnectExpected();

  // The first screen is derived directly from the saved-connection check, so nothing flashes before it settles.
  const [selectedRoute, setCurrentRoute] = useState<string | null>(null);
  const currentRoute = selectedRoute ?? (autoConnectExpected ? 'Interface' : 'Connect');

  const handleNavigate = React.useCallback((route: string) => {
    setCurrentRoute(route);
  }, []);

  const navigateSafelyFloating = (routeName: string, params?: Record<string, any>) => {
    if (navigationRef.current?.navigate) {
      // Type assertion to bypass strict typing for dynamic navigation
      (navigationRef.current.navigate as (routeName: string, params?: Record<string, any>) => void)(routeName, params);
    } else {
      console.warn(`[FloatingNavLayout] No valid main navigation available for: ${routeName}`);
    }
  };

  const floatingNavigation = React.useMemo(() => ({
    navigate: (routeName: string, params?: Record<string, any>) => {
      if (['Interface', 'Connect', 'Settings'].includes(routeName)) {
        handleNavigate(routeName);
      } else if (EXTERNAL_ROUTES.includes(routeName)) {
        navigateSafelyFloating(routeName, params);
      } else {
        navigateSafelyFloating(routeName, params);
      }
    },
    addListener: (_event: string, _callback: () => void) => {
      // Screens remain mounted; listeners not used
      return () => {};
    },
    getParent: () => navigationRef.current || null,
  }), [handleNavigate]);

  return (
    <SplashGate ready={autoConnectExpected !== null}>
      <LinearGradient
        colors={[tokens.color.wallDeep, tokens.color.wallSlate, tokens.color.wallDeep]}
        locations={[0, 0.6, 1]}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['top', 'left', 'right']}>
          <TabPanes currentRoute={currentRoute} navigation={floatingNavigation} />
          <FloatingTabBar wide currentRoute={currentRoute} onNavigate={handleNavigate} />
        </SafeAreaView>
      </LinearGradient>
    </SplashGate>
  );
}

function MainLayout() {
  const isTV = getDeviceType().isTV;

  if (isTV) {
    return <WideLayout />
  }

  // Phone gets the floating capsule bar, tablets get the flat bottom bar, TV gets the rail.
  if (isPhoneLayout()) {
    return <PhoneLayout />
  }

  return <FloatingNavLayout />
}

const FreeShowNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: tokens.color.accent,
    background: tokens.color.wallDeep,
    card: tokens.color.surface,
    text: tokens.color.ink,
    border: tokens.color.line,
    notification: tokens.color.accent,
  },
};

export default Sentry.wrap(function App() {

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await configService.loadConfiguration();
        ErrorLogger.info('App configuration loaded successfully', 'App');
      } catch (error) {
        ErrorLogger.error('Failed to load app configuration', 'App', error instanceof Error ? error : new Error(String(error)));
      }
    };

    initializeApp();
  }, []);

  useEffect(() => {
    const checkForUpdates = async () => {
      if (__DEV__) {
        return;
      }

      try {
        const update = await Updates.checkForUpdateAsync();

        if (update.isAvailable) {
          ErrorLogger.info('Update available, downloading...', 'App');
          await Updates.fetchUpdateAsync();
          ErrorLogger.info('Update downloaded, reloading app...', 'App');
          await Updates.reloadAsync();
        } else {
          ErrorLogger.info('App is up to date', 'App');
        }
      } catch (error) {
        ErrorLogger.error('Error checking for updates', 'App', error instanceof Error ? error : new Error(String(error)));
      }
    };

    checkForUpdates();
  }, []);

  const quickActionRef = React.useRef<any>(null);

  useEffect(() => {
    const handleQuickAction = (action: QuickActions.Action | null) => {
      if (!action || !action.params) return;

      const params = action.params as any;

      if (params.type === 'connect-history') {
        ErrorLogger.info(`[QuickActions] Auto-connecting to: ${params.host}`, 'App');
        quickActionRef.current = params;
      }
    };

    if (QuickActions.initial) {
      handleQuickAction(QuickActions.initial);
    }

    const subscription = QuickActions.addListener<QuickActions.Action>((action) => {
      handleQuickAction(action);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <ErrorBoundary
      onError={(error, errorInfo) => {
        ErrorLogger.fatal('App-level Error', 'App', error, new Error(JSON.stringify(errorInfo)));
      }}
    >
      <SafeAreaProvider>
        <AppContextProvider navigation={navigationRef} quickActionRef={quickActionRef}>
          <NavigationContainer ref={navigationRef} theme={FreeShowNavigationTheme}>
            <Stack.Navigator
              screenOptions={{
                headerShown: false,
                cardStyle: {
                  backgroundColor: tokens.color.wallDeep,
                },
                cardStyleInterpolator: ({ current, layouts }) => ({
                  cardStyle: {
                    transform: [
                      {
                        translateX: current.progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [layouts.screen.width, 0],
                        }),
                      },
                    ],
                    opacity: current.progress.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0, 0.8, 1],
                    }),
                  },
                  overlayStyle: {
                    backgroundColor: 'transparent',
                  },
                }),
                transitionSpec: {
                  open: {
                    animation: 'timing',
                    config: {
                      duration: 200,
                      easing: require('react-native').Easing.out(require('react-native').Easing.exp),
                    },
                  },
                  close: {
                    animation: 'timing',
                    config: {
                      duration: 180,
                      easing: require('react-native').Easing.in(require('react-native').Easing.exp),
                    },
                  },
                },
              }}
            >
              <Stack.Screen name="Main" component={MainLayout} />
              <Stack.Screen
                name="WebView"
                options={{
                  presentation: 'modal',
                  headerShown: false,
                  gestureEnabled: true,
                  cardOverlayEnabled: true,
                  cardStyleInterpolator: ({ current, layouts }) => {
                    return {
                      cardStyle: {
                        transform: [
                          {
                            translateY: current.progress.interpolate({
                              inputRange: [0, 1],
                              outputRange: [layouts.screen.height, 0],
                            }),
                          },
                        ],
                      },
                    };
                  },
                }}
              >
                {(props) => (
                  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('WebViewScreen Error', 'App', error, { errorInfo })}>
                    <WebViewScreen {...props} />
                  </ErrorBoundary>
                )}
              </Stack.Screen>
              <Stack.Screen
                name="APIScreen"
                options={{
                  presentation: 'modal',
                  headerShown: false,
                  gestureEnabled: true,
                  cardOverlayEnabled: true,
                  cardStyleInterpolator: ({ current, layouts }) => {
                    return {
                      cardStyle: {
                        transform: [
                          {
                            translateY: current.progress.interpolate({
                              inputRange: [0, 1],
                              outputRange: [layouts.screen.height, 0],
                            }),
                          },
                        ],
                      },
                    };
                  },
                }}
              >
                {(props) => (
                  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('APIScreen Error', 'App', error, { errorInfo })}>
                    <APIScreen {...props} />
                  </ErrorBoundary>
                )}
              </Stack.Screen>

              <Stack.Screen
                name="APICategory"
                options={{
                  presentation: 'card',
                  headerShown: false,
                }}
              >
                {(props) => (
                  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('APICategoryScreen Error', 'App', error, { errorInfo })}>
                    <APICategoryScreen {...props} />
                  </ErrorBoundary>
                )}
              </Stack.Screen>

              <Stack.Screen
                name="ConnectionHistory"
                options={{
                  presentation: 'card',
                  cardStyle: {
                    backgroundColor: 'transparent',
                  },
                  cardStyleInterpolator: ({ current, layouts }) => ({
                    cardStyle: {
                      transform: [
                        {
                          translateX: current.progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [layouts.screen.width, 0],
                          }),
                        },
                      ],
                    },
                    overlayStyle: {
                      opacity: current.progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 0.5],
                      }),
                    },
                  }),
                  transitionSpec: {
                    open: {
                      animation: 'timing',
                      config: {
                        duration: 100,
                        easing: require('react-native').Easing.out(require('react-native').Easing.cubic),
                      },
                    },
                    close: {
                      animation: 'timing',
                      config: {
                        duration: 100,
                        easing: require('react-native').Easing.in(require('react-native').Easing.cubic),
                      },
                    },
                  },
                }}
              >
                {(props) => (
                  <ErrorBoundary onError={(error, errorInfo) => ErrorLogger.error('ConnectionHistoryScreen Error', 'App', error, { errorInfo })}>
                    <ConnectionHistoryScreen {...props} />
                  </ErrorBoundary>
                )}
              </Stack.Screen>
            </Stack.Navigator>
            <StatusBar
              style="light"
              translucent={true}
            />
          </NavigationContainer>
        </AppContextProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
});