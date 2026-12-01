import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Linking, StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { configService } from '../config/AppConfig';
import { useConnection, useSettings } from '../contexts';
import { useAppLaunch } from '../hooks/useAppLaunch';
import { useInterfaceNavigation } from '../hooks/useInterfaceNavigation';
import { useModalState } from '../hooks/useModalState';
import { settingsRepository } from '../repositories';
import { ErrorLogger } from '../services/ErrorLogger';
import { FreeShowTheme } from '../theme/FreeShowTheme';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { getDeviceType, getWideLayout, isPhoneLayout } from '../utils/navigationUtils';
import ScreenTitle from '../components/ScreenTitle';

import CompactPopup from '../components/CompactPopup';
import ConfirmationModal from '../components/ConfirmationModal';
import DisabledInterfaceModal from '../components/DisabledInterfaceModal';
import EditNicknameModal from '../components/EditNicknameModal';
import EnableInterfaceModal from '../components/EnableInterfaceModal';
import ErrorModal from '../components/ErrorModal';
import HomeBand, { BAND_OVERLAP } from '../components/home/HomeBand';
import ServerHeader from '../components/home/ServerHeader';
import ShowCard from '../components/home/ShowCard';
import { TV_RAIL_WIDTH } from '../components/TvRail';
import TVFocusable from '../components/TVFocusable';

interface InterfaceScreenProps {
  navigation: any;
}

const InterfaceScreen: React.FC<InterfaceScreenProps> = ({ navigation }) => {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { state, actions } = useConnection();
  const { isTV } = getDeviceType();
  const isPhone = isPhoneLayout();

  const {
    isConnected,
    connectionHost,
    connectionName,
    currentShowPorts,
    connectionStatus,
  } = state;
  const { disconnect, updateShowPorts, cancelConnection } = actions;

  const { history, actions: settingsActions } = useSettings();
  const [showEditNickname, setShowEditNickname] = useState(false);
  const [editingConnection, setEditingConnection] = useState<any>(null);

  // Separate animation values for main content to avoid being consumed by placeholder
  const contentFade = React.useRef(new Animated.Value(0)).current;
  const contentSlide = React.useRef(new Animated.Value(50)).current;

  const modalState = useModalState();
  const navigationHandlers = useInterfaceNavigation(navigation, connectionHost, isConnected);
  const appLaunch = useAppLaunch();

  // Only animate once per cold start (session); render instantly on reconnect to avoid janky re-entry
  const introAnimatingRef = React.useRef(false);
  useEffect(() => {
    if (!isConnected) {
      contentFade.setValue(1);
      contentSlide.setValue(0);
      introAnimatingRef.current = false;
      return;
    }

    const shouldAnimate = appLaunch.shouldInterfaceIntroAnimate();
    if (shouldAnimate && !introAnimatingRef.current) {
      introAnimatingRef.current = true;
      contentFade.setValue(0);
      contentSlide.setValue(50);
      requestAnimationFrame(() => {
        Animated.parallel([
          Animated.timing(contentFade, {
            toValue: 1,
            duration: appLaunch.getAnimationDuration(),
            useNativeDriver: true,
          }),
          Animated.timing(contentSlide, {
            toValue: 0,
            duration: appLaunch.getSlideDuration(),
            useNativeDriver: true,
          }),
        ]).start(() => {
          appLaunch.markInterfaceIntroComplete();
          introAnimatingRef.current = false;
        });
      });
    } else if (!shouldAnimate && !introAnimatingRef.current) {
      contentFade.setValue(1);
      contentSlide.setValue(0);
    }
  }, [isConnected, contentFade, contentSlide, appLaunch]);

  const showOptions = React.useMemo(() => {
    const defaultPorts = configService.getDefaultShowPorts();
    const currentPorts = currentShowPorts || defaultPorts;
    const options = configService.createShowOptions(
      currentPorts as unknown as Record<string, number>
    );
    return configService.separateInterfaceOptions(options).allOptions;
  }, [currentShowPorts]);

  // Phone home shows the four show interfaces; the API stays reachable elsewhere.
  const phoneShows = React.useMemo(() => {
    const order = ['remote', 'stage', 'control', 'output'];
    return order
      .map(id => showOptions.find(option => option.id === id))
      .filter((option): option is ShowOption => !!option);
  }, [showOptions]);

  const apiOption = React.useMemo(() => showOptions.find(option => option.id === 'api'), [showOptions]);

  const phoneCardWidth = (windowWidth - 32 - 14) / 2;

  const handleShowSelect = (show: ShowOption) => {
    // Check if interface is disabled
    if (!show.port || show.port === 0) {
      modalState.showDisabledInterfaceModal(show);
      return;
    }
    navigationHandlers.handleShowSelect(show);
  };

  // Do not block on AsyncStorage; animation is session-scoped

  const handleDisconnect = () => {
    modalState.showDisconnectConfirmModal();
  };

  const confirmDisconnect = () => {
    disconnect();
    modalState.hideDisconnectConfirmModal();
    navigationHandlers.navigateToConnect();
  };

  const getInterfaceUrl = (show: ShowOption): string | null => {
    if (!connectionHost) {
      modalState.showErrorModal(t('common.error'), t('errors.noConnectionHost'));
      return null;
    }
    return `http://${connectionHost}:${show.port}`;
  };

  const openCompactPopup = (show: ShowOption) => {
    modalState.showCompactPopup(show);
  };

  const copyToClipboard = async (show: ShowOption) => {
    const url = getInterfaceUrl(show);
    if (!url) return;

    try {
      await Clipboard.setStringAsync(url);
      modalState.hideCompactPopup();
    } catch {
      modalState.showErrorModal(t('common.error'), t('errors.failedToCopyUrl'));
    }
  };

  const openInBrowser = async (show: ShowOption) => {
    const url = getInterfaceUrl(show);
    if (!url) return;

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
        modalState.hideCompactPopup();
      } else {
        modalState.showErrorModal(t('common.error'), t('errors.cannotOpenUrl'));
      }
    } catch {
      modalState.showErrorModal(t('common.error'), t('errors.failedToOpenUrl'));
    }
  };

  const getDefaultPortForInterface = (interfaceId: string): string => {
    const defaultPorts = configService.getDefaultShowPorts();
    const portMap: Record<string, number> = {
      api: defaultPorts.api,
      remote: defaultPorts.remote,
      stage: defaultPorts.stage,
      control: defaultPorts.control,
      output: defaultPorts.output,
    };
    return String(portMap[interfaceId] ?? defaultPorts.api);
  };

  const handleDisabledInterfaceClick = (show: ShowOption) => {
    modalState.showDisabledInterfaceModal(show);
  };

  const handleEnableInterfaceFromPopup = (show: ShowOption) => {
    const defaultPort = getDefaultPortForInterface(show.id);
    modalState.showEnableInterfaceModal(show, defaultPort);
  };

  const handleEditConnectionName = useCallback(() => {
    if (!connectionHost) return;

    const historyItem = history.find(h => h.host === connectionHost);
    if (!historyItem) return;

    setEditingConnection(historyItem);
    setShowEditNickname(true);
  }, [connectionHost, history]);

  const handleNicknameSaved = useCallback(async (nickname: string) => {
    // Refresh history and update connection name
    await settingsActions.refreshHistory();
    actions.updateConnectionName(nickname);
    setEditingConnection(null);
  }, [settingsActions, actions]);

  const handleEditError = useCallback((error: string) => {
    modalState.showErrorModal(t('common.error'), error);
  }, [modalState, t]);

  const handleCloseEditModal = useCallback(() => {
    setShowEditNickname(false);
    setEditingConnection(null);
  }, []);

  const handleEnableDisabledInterface = () => {
    const show = modalState.disabledInterfaceModal.show;
    if (!show) return;

    const defaultPort = getDefaultPortForInterface(show.id);

    modalState.hideDisabledInterfaceModal();
    modalState.showEnableInterfaceModal(show, defaultPort);
  };

  const handleEnableInterfaceSave = async (port: string) => {
    const show = modalState.enableInterfaceModal.show;
    if (!show || !port || !currentShowPorts) return;

    const portNumber = parseInt(port, 10);
    if (isNaN(portNumber) || portNumber < 1 || portNumber > 65535) {
      modalState.showErrorModal(
        t('modals.enableInterface.invalidPort'),
        t('modals.enableInterface.invalidPortMessage')
      );
      return;
    }

    try {
      const updatedPorts = { ...currentShowPorts };
      updatedPorts[show.id as keyof typeof updatedPorts] = portNumber;
      await updateShowPorts(updatedPorts);
      modalState.hideEnableInterfaceModal();
    } catch (error) {
      ErrorLogger.error(
        'Failed to enable interface',
        'InterfaceScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      modalState.showErrorModal(t('common.error'), t('errors.failedToEnableInterface'));
    }
  };

  const handleDisableInterface = async (show: ShowOption) => {
    if (!currentShowPorts) return;

    const updatedPorts = { ...currentShowPorts };
    updatedPorts[show.id as keyof typeof updatedPorts] = 0;

    const enabledInterfaces = Object.values(updatedPorts).filter(port => port > 0);
    if (enabledInterfaces.length === 0) {
      modalState.showErrorModal(
        t('modals.disableInterface.cannotDisable'),
        t('modals.disableInterface.cannotDisableMessage')
      );
      return;
    }

    try {
      await updateShowPorts(updatedPorts);
      modalState.hideCompactPopup();
    } catch (error) {
      ErrorLogger.error(
        'Failed to disable interface',
        'InterfaceScreen',
        error instanceof Error ? error : new Error(String(error))
      );
      modalState.showErrorModal(t('common.error'), t('errors.failedToDisableInterface'));
    }
  };

  // Tablet and TV show the same redesigned home: title, computer card, interface cards.
  const wide = getWideLayout();
  const gridScale = wide.scale;
  const tvCardWidth = Math.floor((windowWidth - TV_RAIL_WIDTH - 96 - 2 * wide.padH - 60) / 4);
  const tabletCardWidth = (windowWidth - 64 - 14) / 2;
  const homeCardWidth = isTV ? tvCardWidth : tabletCardWidth;
  const homeShows = phoneShows;
  const px = (value: number) => Math.round(value * gridScale);

  const handleHomeDisconnect = () => {
    modalState.showDisconnectConfirmModal();
  };

  const modals = (
    <>
      <CompactPopup
        visible={modalState.compactPopup.visible}
        show={modalState.compactPopup.show}
        connectionHost={connectionHost}
        onClose={modalState.hideCompactPopup}
        onCopyToClipboard={copyToClipboard}
        onOpenInBrowser={openInBrowser}
        onOpenShow={handleShowSelect}
        onEnableInterface={handleEnableInterfaceFromPopup}
        onDisableInterface={handleDisableInterface}
      />

      <ConfirmationModal
        visible={modalState.showDisconnectConfirm}
        title="Disconnect"
        message="Are you sure you want to disconnect from FreeShow?"
        confirmText="Disconnect"
        cancelText="Cancel"
        confirmStyle="destructive"
        icon="log-out-outline"
        onConfirm={confirmDisconnect}
        onCancel={modalState.hideDisconnectConfirmModal}
      />

      <DisabledInterfaceModal
        visible={modalState.disabledInterfaceModal.visible}
        show={modalState.disabledInterfaceModal.show}
        onEnable={handleEnableDisabledInterface}
        onCancel={modalState.hideDisabledInterfaceModal}
      />

      <EnableInterfaceModal
        visible={modalState.enableInterfaceModal.visible}
        show={modalState.enableInterfaceModal.show}
        onClose={modalState.hideEnableInterfaceModal}
        onSave={handleEnableInterfaceSave}
        onCancel={modalState.hideEnableInterfaceModal}
      />

      <ErrorModal
        visible={navigationHandlers.errorModal.visible}
        title={navigationHandlers.errorModal.title}
        message={navigationHandlers.errorModal.message}
        onClose={navigationHandlers.hideError}
      />

      <EditNicknameModal
        visible={showEditNickname}
        connection={editingConnection}
        onClose={handleCloseEditModal}
        onSaved={handleNicknameSaved}
        onError={handleEditError}
      />
    </>
  );

  if (isPhone) {
    return (
      <View style={styles.phoneContainer}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

        <Animated.ScrollView
          style={{
            opacity: contentFade,
            transform: [{ translateY: contentSlide }],
          }}
          contentContainerStyle={styles.phoneContent}
          showsVerticalScrollIndicator={false}
        >
          <HomeBand title={t('app.name')} />

          <View style={styles.phoneHeaderWrap}>
          <ServerHeader
            isConnected={isConnected}
            isConnecting={connectionStatus === 'connecting'}
            connectionName={connectionName}
            connectionHost={connectionHost}
            onPressConnect={navigationHandlers.navigateToConnect}
            onCancelConnect={cancelConnection}
            onEditName={handleEditConnectionName}
            onDisconnect={handleDisconnect}
          />
          </View>

          <View style={styles.phoneGrid}>
            {phoneShows.map(show => (
              <ShowCard
                key={show.id}
                show={show}
                width={phoneCardWidth}
                onPress={() => handleShowSelect(show)}
                onLongPress={() => openCompactPopup(show)}
              />
            ))}
          </View>

          {apiOption && (
            <TouchableOpacity
              style={styles.phoneApiLink}
              onPress={() => handleShowSelect(apiOption)}
              accessibilityRole="button"
            >
              <Text style={styles.phoneApiText}>{t('interfaces.api.title')}</Text>
            </TouchableOpacity>
          )}
        </Animated.ScrollView>

        {modals}
      </View>
    );
  }

  const redesignedHome = (
    <View style={styles.redesignedContainer}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <Animated.ScrollView
        style={{
          flex: 1,
          opacity: contentFade,
          transform: [{ translateY: contentSlide }],
        }}
        contentContainerStyle={{
          paddingHorizontal: wide.padH,
          paddingTop: wide.padTop,
          paddingBottom: wide.padBottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenTitle title={t('app.name')} scale={gridScale} tv={isTV} />

        <ServerHeader
          isConnected={isConnected}
          isConnecting={connectionStatus === 'connecting'}
          connectionName={connectionName}
          connectionHost={connectionHost}
          onPressConnect={navigationHandlers.navigateToConnect}
          onCancelConnect={cancelConnection}
          onEditName={handleEditConnectionName}
          onDisconnect={handleHomeDisconnect}
          scale={gridScale}
          hasTVPreferredFocus={isTV}
        />

        <View
          style={{
            flexDirection: 'row',
            flexWrap: isTV ? 'nowrap' : 'wrap',
            gap: isTV ? 20 : 14,
            marginTop: px(22),
          }}
        >
          {homeShows.map(show => (
            <ShowCard
              key={show.id}
              show={show}
              width={homeCardWidth}
              scale={gridScale}
              onPress={() => handleShowSelect(show)}
              onLongPress={() => openCompactPopup(show)}
            />
          ))}
        </View>

        {apiOption && (
          isTV ? (
            <TVFocusable
              onPress={() => handleShowSelect(apiOption)}
              focusRadius={px(14)}
              containerStyle={{ alignSelf: 'flex-start' }}
              style={{ alignSelf: 'flex-start', marginTop: px(18), paddingVertical: px(10), paddingHorizontal: px(16) }}
            >
              <Text style={{ fontSize: px(15), fontWeight: '600', color: tokens.color.inkDim }}>
                {t('interfaces.api.title')}
              </Text>
            </TVFocusable>
          ) : (
            <TouchableOpacity
              style={{ alignSelf: 'flex-start', marginTop: px(18), paddingVertical: px(10), paddingHorizontal: px(16) }}
              onPress={() => handleShowSelect(apiOption)}
              accessibilityRole="button"
            >
              <Text style={{ fontSize: px(15), fontWeight: '600', color: tokens.color.inkDim }}>
                {t('interfaces.api.title')}
              </Text>
            </TouchableOpacity>
          )
        )}
      </Animated.ScrollView>

      {modals}
    </View>
  );

  return redesignedHome;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  redesignedContainer: {
    flex: 1,
  },
  phoneContainer: {
    flex: 1,
  },
  phoneContent: {
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 132,
  },
  phoneTitle: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1.02,
    color: tokens.color.ink,
    paddingHorizontal: 4,
    marginBottom: 18,
  },
  phoneApiLink: {
    alignSelf: 'center',
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  phoneApiText: {
    fontSize: 15,
    fontWeight: '600',
    color: tokens.color.inkDim,
  },
  phoneHeaderWrap: {
    marginTop: -BAND_OVERLAP,
  },
  phoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 22,
  },
  content: {
    flex: 1,
    paddingHorizontal: FreeShowTheme.spacing.lg,
    paddingTop: FreeShowTheme.spacing.md,
    paddingBottom: 40, // Space for bottom bar navigation
  },
  contentWithFloatingNav: {
    flex: 1,
    paddingHorizontal: FreeShowTheme.spacing.lg,
    paddingTop: FreeShowTheme.spacing.md,
    paddingBottom: 120,
  },

  // Interfaces Section
  interfacesSection: {
    flex: 1,
    paddingHorizontal: 0,
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  sectionTitleLarge: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  sectionTitleLargeTablet: {
    fontSize: 20,
  },
  interfacesContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },

  interfacesRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  // Interface Cards
  interfaceCardWrapper: {
    marginBottom: 8,
  },
  halfWidth: {
    width: '48%',
  },
  halfWidthTablet: {
    width: '49%',
  },
  fullWidth: {
    width: '100%',
  },
  interfaceCard: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  interfaceCardPressed: {
    transform: [{ scale: 0.98 }],
  },
  disabledCard: {
    opacity: 0.6,
  },

  // Loading State
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 16,
    fontWeight: '500',
  },
});

export default InterfaceScreen;
