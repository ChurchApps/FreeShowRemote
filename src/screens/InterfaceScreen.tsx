import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, ScrollView, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SignOut } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConnectReveal } from '../utils/connectReveal';

import { configService } from '../config/AppConfig';
import { useConnection, useSettings } from '../contexts';
import { useInterfaceNavigation } from '../hooks/useInterfaceNavigation';
import { useModalState } from '../hooks/useModalState';
import { ShowOption } from '../types';
import { getDeviceType, getWideLayout, isPhoneLayout } from '../utils/navigationUtils';
import ScreenTitle from '../components/ScreenTitle';

import ConfirmationModal from '../components/ConfirmationModal';
import EditNicknameModal from '../components/EditNicknameModal';
import ErrorModal from '../components/ErrorModal';
import InterfaceSheet from '../components/InterfaceSheet';
import { GLOBAL_HEADER_BODY } from '../components/GlobalHeader';
import ServerHeader, { SERVER_HEADER_HEIGHT } from '../components/home/ServerHeader';
import Reveal from '../components/Reveal';
import ShowCard from '../components/home/ShowCard';
import { TV_RAIL_WIDTH } from '../components/TvRail';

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
  const reveal = useConnectReveal();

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
    const currentPorts = currentShowPorts || (isConnected
      ? { remote: 0, stage: 0, control: 0, output: 0, api: 0 }
      : defaultPorts);
    const options = configService.createShowOptions(
      currentPorts as unknown as Record<string, number>
    );
    return configService.separateInterfaceOptions(options).allOptions;
  }, [currentShowPorts, isConnected]);

  const phoneShows = React.useMemo(() => {
    const order = ['remote', 'stage', 'control', 'output'];
    return order
      .map(id => showOptions.find(option => option.id === id))
      .filter((option): option is ShowOption => !!option);
  }, [showOptions]);

  const apiOption = React.useMemo(() => showOptions.find(option => option.id === 'api'), [showOptions]);

  const phoneCardWidth = (windowWidth - 32 - 12) / 2;

  const PHONE_HEADER_H = SERVER_HEADER_HEIGHT;
  const PHONE_API_H = 108;
  const phoneFixed = insets.top + GLOBAL_HEADER_BODY + 24 + PHONE_HEADER_H + 12 + 12 + 12 + PHONE_API_H + insets.bottom + 108;
  const phoneCardHeight = Math.round(Math.min(244, Math.max(130, (windowHeight - phoneFixed) / 2)));

  const handleShowSelect = (show: ShowOption) => {
    if (!isConnected) {
      navigationHandlers.navigateToConnect();
      return;
    }
    if (!show.port || show.port === 0) {
      enableOnDefaultPort(show);
      return;
    }
    navigationHandlers.handleShowSelect(show);
  };


  const handleDisconnect = () => {
    modalState.showDisconnectConfirmModal();
  };

  const confirmDisconnect = () => {
    disconnect();
    modalState.hideDisconnectConfirmModal();
    navigationHandlers.navigateToConnect();
  };

  const openCompactPopup = (show: ShowOption) => {
    modalState.showCompactPopup(show);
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

  const enableOnDefaultPort = async (show: ShowOption) => {
    if (!currentShowPorts) return;
    try {
      await updateShowPorts({ ...currentShowPorts, [show.id]: Number(getDefaultPortForInterface(show.id)) });
    } catch {
      modalState.showErrorModal(t('common.error'), t('errors.failedToEnableInterface'));
    }
  };

  const handleEditConnectionName = useCallback(() => {
    if (!connectionHost) return;

    const historyItem = history.find(h => h.host === connectionHost);
    if (!historyItem) return;

    setEditingConnection(historyItem);
    setShowEditNickname(true);
  }, [connectionHost, history]);

  const handleNicknameSaved = useCallback(async (nickname: string) => {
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

  const wide = getWideLayout();
  const gridScale = isTV ? wide.scale : 1;
  const tvCardWidth = Math.floor((windowWidth - TV_RAIL_WIDTH - 96 - 2 * wide.padH - 60) / 4);
  const tabletContentWidth = windowWidth - 64;
  const tabletCardWidth = (tabletContentWidth - 16) / 2;
  const homeCardWidth = isTV ? tvCardWidth : tabletCardWidth;
  const homeShows = phoneShows;
  const px = (value: number) => Math.round(value * gridScale);
  // Cap tablet cards so a large screen adds breathing room instead of oversized art.
  const tabletCardHeight = Math.min(260, Math.max(200, Math.floor((
    windowHeight - insets.top - insets.bottom - wide.padTop - wide.padBottom
    - px(64 + SERVER_HEADER_HEIGHT + 22 + 16) - 16
  ) / 3)));

  const handleHomeDisconnect = () => {
    modalState.showDisconnectConfirmModal();
  };

  const renderApiCard = (width: number, height: number, scale: number) =>
    apiOption && (
      <View style={{ marginTop: Math.round((isPhone ? 12 : 16) * scale) }}>
        <ShowCard
          show={apiOption}
          wide={isPhone || isTV}
          index={3}
          width={width}
          height={height}
          maxArtWidth={!isPhone && !isTV ? 200 : undefined}
          scale={scale}
          inactive={!isConnected || !apiOption.port}
          onPress={() => handleShowSelect(apiOption)}
          onLongPress={() => isConnected && openCompactPopup(apiOption)}
        />
      </View>
    );

  const modals = (
    <>
      <InterfaceSheet
        show={modalState.compactPopup.visible ? modalState.compactPopup.show : null}
        onClose={modalState.hideCompactPopup}
        onError={message => modalState.showErrorModal(t('common.error'), message)}
      />

      <ConfirmationModal
        visible={modalState.showDisconnectConfirm}
        title="Disconnect"
        message="Are you sure you want to disconnect from FreeShow?"
        confirmText="Disconnect"
        cancelText="Cancel"
        confirmStyle="destructive"
        icon={SignOut}
        onConfirm={confirmDisconnect}
        onCancel={modalState.hideDisconnectConfirmModal}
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
      <Animated.View style={[styles.phoneContainer, reveal]}>
        <StatusBar barStyle="light-content" />

        <ScrollView
          contentContainerStyle={[styles.phoneContent, { paddingBottom: insets.bottom + 108 }]}
          showsVerticalScrollIndicator={false}
        >
          <Reveal style={styles.phoneHeaderWrap}>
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
          </Reveal>

          <View style={styles.phoneGrid}>
            {phoneShows.map(show => (
              <ShowCard
                key={show.id}
                index={1 + Math.floor(phoneShows.indexOf(show) / 2)}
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
      </Animated.View>
    );
  }

  const redesignedHome = (
    <Animated.View style={[styles.redesignedContainer, reveal]}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: wide.padH,
          paddingTop: wide.padTop,
          paddingBottom: wide.padBottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenTitle title={t('app.name')} scale={gridScale} tv={isTV} logo={!isTV} />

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

        <View
          style={{
            flexDirection: 'row',
            flexWrap: isTV ? 'nowrap' : 'wrap',
            gap: isTV ? 20 : 16,
            marginTop: px(22),
          }}
        >
          {homeShows.map(show => (
            <ShowCard
              key={show.id}
              index={1 + homeShows.indexOf(show)}
              show={show}
              width={homeCardWidth}
              height={isTV ? undefined : tabletCardHeight}
              maxArtWidth={isTV ? undefined : 200}
              scale={gridScale}
              inactive={!isConnected || !show.port}
              onPress={() => handleShowSelect(show)}
              onLongPress={() => isConnected && openCompactPopup(show)}
            />
          ))}
        </View>

        {renderApiCard(isTV ? tvCardWidth * 4 + 60 : tabletContentWidth, isTV ? px(64) : tabletCardHeight, gridScale)}
      </ScrollView>

      {modals}
    </Animated.View>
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
    paddingTop: 24,
  },
  phoneHeaderWrap: {},
  phoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
});

export default InterfaceScreen;
