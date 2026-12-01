import * as Clipboard from 'expo-clipboard';
import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { configService } from '../config/AppConfig';
import { useConnection, useSettings } from '../contexts';
import { useInterfaceNavigation } from '../hooks/useInterfaceNavigation';
import { useModalState } from '../hooks/useModalState';
import { settingsRepository } from '../repositories';
import { ErrorLogger } from '../services/ErrorLogger';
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
import HomeBand, { BAND_BODY, BAND_OVERLAP } from '../components/home/HomeBand';
import ServerHeader from '../components/home/ServerHeader';
import ShowCard from '../components/home/ShowCard';
import { TV_RAIL_WIDTH } from '../components/TvRail';
import FadeIn from '../components/FadeIn';

interface InterfaceScreenProps {
  navigation: any;
}

const InterfaceScreen: React.FC<InterfaceScreenProps> = ({ navigation }) => {
  const { t } = useTranslation();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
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
  const { disconnect, updateShowPorts, cancelConnection, reconnect } = actions;
  const retryConnection = useCallback(() => {
    reconnect().catch(() => undefined);
  }, [reconnect]);

  const { history, actions: settingsActions } = useSettings();
  const [showEditNickname, setShowEditNickname] = useState(false);
  const [editingConnection, setEditingConnection] = useState<any>(null);

  const modalState = useModalState();
  const navigationHandlers = useInterfaceNavigation(navigation, connectionHost, isConnected);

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

  const phoneCardWidth = (windowWidth - 32 - 12) / 2;

  // Phone: size everything from the window so four cards, the API row and the tab bar fit without scrolling.
  const PHONE_HEADER_H = 84;
  const PHONE_API_H = 60;
  const phoneFixed = insets.top + BAND_BODY + 12 + PHONE_HEADER_H + 12 + 12 + 12 + PHONE_API_H + insets.bottom + 108;
  const phoneCardHeight = Math.round(Math.min(228, Math.max(130, (windowHeight - phoneFixed) / 2)));

  const handleShowSelect = (show: ShowOption) => {
    if (!isConnected) {
      navigationHandlers.navigateToConnect();
      return;
    }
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

  const renderApiCard = (width: number, height: number, scale: number) =>
    apiOption && (
      <View style={{ marginTop: Math.round((isPhone ? 12 : 16) * scale) }}>
        <ShowCard
          show={apiOption}
          wide
          width={width}
          height={height}
          scale={scale}
          index={4}
          inactive={!isConnected}
          onPress={() => handleShowSelect(apiOption)}
          onLongPress={() => isConnected && openCompactPopup(apiOption)}
        />
      </View>
    );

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

        <ScrollView
          contentContainerStyle={[styles.phoneContent, { paddingBottom: insets.bottom + 108 }]}
          showsVerticalScrollIndicator={false}
        >
          <HomeBand title={t('app.name')} />

          <FadeIn index={1} style={styles.phoneHeaderWrap}>
            <ServerHeader
              isConnected={isConnected}
              isConnecting={connectionStatus === 'connecting'}
              hasError={connectionStatus === 'error'}
              onRetry={retryConnection}
              connectionName={connectionName}
              connectionHost={connectionHost}
              onPressConnect={navigationHandlers.navigateToConnect}
              onCancelConnect={cancelConnection}
              onEditName={handleEditConnectionName}
              onDisconnect={handleDisconnect}
              height={PHONE_HEADER_H}
            />
          </FadeIn>

          <View style={styles.phoneGrid}>
            {phoneShows.map((show, i) => (
              <ShowCard
                key={show.id}
                index={2 + Math.floor(i / 2)}
                show={show}
                width={phoneCardWidth}
                height={phoneCardHeight}
                inactive={!isConnected || !show.port}
                onPress={() => handleShowSelect(show)}
                onLongPress={() => isConnected && openCompactPopup(show)}
              />
            ))}
          </View>

          {renderApiCard(windowWidth - 32, PHONE_API_H, 1)}
        </ScrollView>

        {modals}
      </View>
    );
  }

  const redesignedHome = (
    <View style={styles.redesignedContainer}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: wide.padH,
          paddingTop: wide.padTop,
          paddingBottom: wide.padBottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        <FadeIn index={0}>
          <ScreenTitle title={t('app.name')} scale={gridScale} tv={isTV} />
        </FadeIn>

        <FadeIn index={1}>
        <ServerHeader
          isConnected={isConnected}
          isConnecting={connectionStatus === 'connecting'}
          hasError={connectionStatus === 'error'}
          onRetry={retryConnection}
          connectionName={connectionName}
          connectionHost={connectionHost}
          onPressConnect={navigationHandlers.navigateToConnect}
          onCancelConnect={cancelConnection}
          onEditName={handleEditConnectionName}
          onDisconnect={handleHomeDisconnect}
          scale={gridScale}
          hasTVPreferredFocus={isTV}
        />
        </FadeIn>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: isTV ? 'nowrap' : 'wrap',
            gap: isTV ? 20 : 14,
            marginTop: px(22),
          }}
        >
          {homeShows.map((show, i) => (
            <ShowCard
              key={show.id}
              index={2 + Math.floor(i / (isTV ? 2 : 2))}
              show={show}
              width={homeCardWidth}
              scale={gridScale}
              inactive={!isConnected || !show.port}
              onPress={() => handleShowSelect(show)}
              onLongPress={() => isConnected && openCompactPopup(show)}
            />
          ))}
        </View>

        {renderApiCard(isTV ? tvCardWidth * 4 + 60 : windowWidth - 64, px(64), gridScale)}
      </ScrollView>

      {modals}
    </View>
  );

  return redesignedHome;
};

const styles = StyleSheet.create({
  redesignedContainer: {
    flex: 1,
  },
  phoneContainer: {
    flex: 1,
  },
  phoneContent: {
    paddingHorizontal: 16,
  },
  phoneHeaderWrap: {
    marginTop: -BAND_OVERLAP,
  },
  phoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
});

export default InterfaceScreen;
