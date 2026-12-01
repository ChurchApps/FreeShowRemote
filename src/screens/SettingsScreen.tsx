import Constants from 'expo-constants';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { CaretRight, Check, Code, Desktop, Play, Prohibit, Sliders, Television } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, ScrollView, StyleSheet, Switch, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmationModal from '../components/ConfirmationModal';
import FadeIn from '../components/FadeIn';
import PillButton from '../components/PillButton';
import PressScale from '../components/PressScale';
import TVFocusable from '../components/TVFocusable';
import { configService } from '../config/AppConfig';
import { useSettings } from '../contexts';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { getDeviceType, getWideLayout, isPhoneLayout } from '../utils/navigationUtils';
import ScreenTitle from '../components/ScreenTitle';

const LAUNCH_ICONS: Record<string, React.ComponentType<any>> = {
  none: Prohibit,
  remote: Play,
  stage: Desktop,
  control: Sliders,
  output: Television,
  api: Code,
};

interface SettingsScreenProps {
  navigation: any;
}

interface RowProps {
  title: string;
  description?: string;
  onPress?: () => void;
  danger?: boolean;
  children?: React.ReactNode;
  accessibilityHint?: string;
  scale?: number;
  tv?: boolean;
  hasTVPreferredFocus?: boolean;
}

const Row: React.FC<RowProps> = ({
  title,
  description,
  onPress,
  danger,
  children,
  accessibilityHint,
  scale = 1,
  tv = false,
  hasTVPreferredFocus = false,
}) => {
  const px = (value: number) => Math.round(value * scale);

  const content = (
    <>
      <View style={{ flex: 1, paddingRight: px(12) }}>
        <Text
          style={{
            fontSize: px(16),
            fontWeight: 'bold',
            color: danger ? tokens.color.danger : tokens.color.ink,
          }}
        >
          {title}
        </Text>
        {!!description && (
          <Text style={{ fontSize: px(13), lineHeight: px(18), color: tokens.color.inkDim, marginTop: 2 }}>
            {description}
          </Text>
        )}
      </View>
      {!!children && <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>{children}</View>}
    </>
  );

  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: px(16),
    paddingVertical: px(14),
    minHeight: px(64),
    ...(tv && { borderRadius: px(tokens.radius.card), backgroundColor: tokens.color.surface }),
  };

  if (tv && onPress) {
    return (
      <TVFocusable
        onPress={onPress}
        hasTVPreferredFocus={hasTVPreferredFocus}
        focusRadius={Math.round(tokens.radius.card * scale)}
        style={rowStyle}
      >
        {content}
      </TVFocusable>
    );
  }

  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
    <PressScale
      style={rowStyle}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
    >
      {content}
    </PressScale>
  );
};

const Group: React.FC<{ label: string; children?: React.ReactNode; scale?: number; tv?: boolean; index?: number }> = ({
  index = 0,
  label,
  children,
  scale = 1,
  tv = false,
}) => {
  const items = React.Children.toArray(children);
  const radius = Math.round(tokens.radius.card * scale);

  return (
    <FadeIn index={index} style={{ marginTop: Math.round(22 * scale) }}>
      <Text
        style={{
          fontSize: Math.round(15 * scale),
          fontWeight: 'bold',
          color: tokens.color.inkDim,
          marginHorizontal: 4,
          marginBottom: Math.round(10 * scale),
        }}
      >
        {label}
      </Text>
      <View style={tv ? { gap: Math.round(10 * scale) } : { borderRadius: radius, backgroundColor: tokens.color.surface, overflow: 'hidden' }}>
        {items.map((child, index) => (
          <React.Fragment key={index}>
            {!tv && index > 0 && (
              <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tokens.color.line, marginLeft: 16, marginRight: 16 }} />
            )}
            {child}
          </React.Fragment>
        ))}
      </View>
    </FadeIn>
  );
};

const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => {
  const phoneTopInset = useSafeAreaInsets().top;
  const { t } = useTranslation();
  const { settings, history, actions } = useSettings();
  const [autoReconnect, setAutoReconnect] = useState(settings?.autoReconnect || false);
  const [autoLaunchInterface, setAutoLaunchInterface] = useState(settings?.autoLaunchInterface || 'none');
  const [autoLaunchFullscreen, setAutoLaunchFullscreen] = useState(settings?.autoLaunchFullscreen || false);
  const [keepAwake, setKeepAwake] = useState(settings?.keepAwake || false);
  const [showLaunchPicker, setShowLaunchPicker] = useState(false);
  const [showClearHistoryConfirm, setShowClearHistoryConfirm] = useState(false);

  const showOptions: ShowOption[] = [
    {
      id: 'none',
      title: t('settingsScreen.none'),
      description: t('settingsScreen.noneDescription'),
      icon: 'close-circle',
      color: tokens.color.inkFaint,
      port: 0,
    },
    ...configService.getInterfaceConfigs().map(config => ({
      id: config.id,
      title: t(`interfaces.${config.id}.title` as any),
      description: t(`interfaces.${config.id}.description` as any),
      icon: config.icon,
      color: config.color,
      port: 0, // Port not relevant for this usage
    })),
  ];

  useEffect(() => {
    if (settings) {
      setAutoReconnect(settings.autoReconnect || false);
      setAutoLaunchInterface(settings.autoLaunchInterface || 'none');
      setAutoLaunchFullscreen(settings.autoLaunchFullscreen || false);
      setKeepAwake(settings.keepAwake || false);
    }
  }, [settings]);

  useEffect(() => {
    if (keepAwake) {
      activateKeepAwakeAsync();
    } else {
      deactivateKeepAwake();
    }
  }, [keepAwake]);
  const handleKeepAwakeToggle = async (value: boolean) => {
    setKeepAwake(value);
    await actions.updateSettings({ keepAwake: value });
  };

  const handleAutoReconnectToggle = async (value: boolean) => {
    setAutoReconnect(value);

    // If turning off auto-reconnect, also disable auto-launch features
    if (!value) {
      setAutoLaunchInterface('none');
      setAutoLaunchFullscreen(false);
      await actions.updateSettings({
        autoReconnect: value,
        autoLaunchInterface: 'none',
        autoLaunchFullscreen: false,
      });
    } else {
      await actions.updateSettings({ autoReconnect: value });
    }
  };

  const handleAutoLaunchSelect = async (showId: string) => {
    const typedShowId = showId as 'none' | 'remote' | 'stage' | 'control' | 'output' | 'api';
    setAutoLaunchInterface(typedShowId);

    // If setting to 'none' or 'api', disable fullscreen
    if (typedShowId === 'none' || typedShowId === 'api') {
      setAutoLaunchFullscreen(false);
      await actions.updateSettings({
        autoLaunchInterface: typedShowId,
        autoLaunchFullscreen: false,
      });
    } else {
      await actions.updateSettings({ autoLaunchInterface: typedShowId });
    }

    setShowLaunchPicker(false);
  };

  const handleAutoLaunchFullscreenToggle = async (value: boolean) => {
    setAutoLaunchFullscreen(value);
    await actions.updateSettings({ autoLaunchFullscreen: value });
  };

  const handleClearHistory = () => {
    setShowClearHistoryConfirm(true);
  };

  const confirmClearHistory = async () => {
    await actions.clearHistory();
    setShowClearHistoryConfirm(false);
  };

  const getSelectedShow = () => {
    return showOptions.find(option => option.id === autoLaunchInterface) || showOptions[0];
  };

  const selectedShow = getSelectedShow();

  const { isTV } = getDeviceType();
  const isPhone = isPhoneLayout();
  const appVersion = Constants.expoConfig?.version ?? '';

  const switchTrack = { false: tokens.color.line, true: tokens.color.accent };

  const renderContent = (options: {
    scale: number;
    tv: boolean;
    padH: number;
    padTop: number;
    padBottom: number;
  }) => {
    const { scale, tv, padH, padTop, padBottom } = options;
    const px = (value: number) => Math.round(value * scale);

    const switchControl = (value: boolean, onChange: (next: boolean) => void) => (
      <View pointerEvents={tv ? 'none' : 'auto'}>
        <Switch
          style={[styles.settingSwitch, tv && { transform: [{ scale: 1.4 }] }]}
          value={value}
          onValueChange={onChange}
          trackColor={switchTrack}
          thumbColor="#ffffff"
          ios_backgroundColor={tokens.color.line}
        />
      </View>
    );

    return (
      <SafeAreaView style={styles.phoneContainer} edges={['left', 'right']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{
            paddingHorizontal: padH,
            paddingTop: padTop,
            paddingBottom: padBottom,
          }}
          showsVerticalScrollIndicator={false}
        >
          <ScreenTitle title={t('settingsScreen.title')} scale={scale} tv={tv} />
          <Text style={{ fontSize: px(14), color: tokens.color.inkDim, marginHorizontal: px(4), marginTop: px(4), marginBottom: px(6) }}>
            {t('settingsScreen.subtitle')}
          </Text>

          <Group index={0} tv={tv} label={t('settingsScreen.groupScreen')} scale={scale}>
            <Row
              title={t('settingsScreen.keepScreenAwake')}
              description={t('settingsScreen.keepAwakeDescription')}
              scale={scale}
              tv={tv}
              onPress={tv ? () => handleKeepAwakeToggle(!keepAwake) : undefined}
              hasTVPreferredFocus={tv}
            >
              {switchControl(keepAwake, handleKeepAwakeToggle)}
            </Row>

            <Row
              title={t('settingsScreen.autoReconnect')}
              description={t('settingsScreen.autoReconnectDescription')}
              onPress={() => handleAutoReconnectToggle(!autoReconnect)}
              scale={scale}
              tv={tv}
            >
              {switchControl(autoReconnect, handleAutoReconnectToggle)}
            </Row>
          </Group>

          {autoReconnect && (
            <Group index={1} tv={tv} label={t('settingsScreen.groupWhenYouConnect')} scale={scale}>
              <Row
                title={t('settingsScreen.openScreenAutomatically')}
                description={t('settingsScreen.autoLaunchInterfaceDescription')}
                onPress={() => setShowLaunchPicker(true)}
                accessibilityHint="Choose which interface opens after connecting"
                scale={scale}
                tv={tv}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(6), maxWidth: px(180) }}>
                  <Text style={{ fontSize: px(15), color: tokens.color.inkDim }} numberOfLines={1}>
                    {selectedShow.title}
                  </Text>
                  <CaretRight size={px(16)} color={tokens.color.inkFaint} weight="bold" />
                </View>
              </Row>

              {autoLaunchInterface !== 'none' && autoLaunchInterface !== 'api' && (
                <Row
                  title={t('settingsScreen.startInFullscreen')}
                  description={t('settingsScreen.autoLaunchFullscreenDescription')}
                  scale={scale}
                  tv={tv}
                  onPress={tv ? () => handleAutoLaunchFullscreenToggle(!autoLaunchFullscreen) : undefined}
                >
                  {switchControl(autoLaunchFullscreen, handleAutoLaunchFullscreenToggle)}
                </Row>
              )}
            </Group>
          )}

          <Group index={2} tv={tv} label={t('settingsScreen.groupComputers')} scale={scale}>
            <Row
              title={t('settingsScreen.savedComputers')}
              description={t('settingsScreen.connectionHistoryDescription', { count: history.length })}
              onPress={() => navigation.navigate('ConnectionHistory')}
              accessibilityHint="Open the list of saved computers"
              scale={scale}
              tv={tv}
            >
              <CaretRight size={px(16)} color={tokens.color.inkFaint} weight="bold" />
            </Row>

            <Row
              title={t('settingsScreen.clearHistory')}
              onPress={handleClearHistory}
              danger
              accessibilityHint="Remove every saved computer from history"
              scale={scale}
              tv={tv}
            />
          </Group>

          {!!appVersion && (
            <Text style={{ marginTop: px(28), textAlign: 'center', fontSize: px(13), color: tokens.color.inkFaint }}>
              {`v${appVersion}`}
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  };

  return (
    <>
      {isPhone
        ? renderContent({ scale: 1, tv: false, padH: 16, padTop: phoneTopInset + 12, padBottom: 120 })
        : renderContent(getWideLayout())}

      <Modal visible={showLaunchPicker} transparent={true} animationType="fade" onRequestClose={() => setShowLaunchPicker(false)}>
        <View style={[styles.modalOverlay, isPhone ? styles.modalOverlayPhone : styles.modalOverlayCentered]}>
          <View
            style={[
              styles.modalContent,
              isPhone
                ? { borderTopLeftRadius: tokens.radius.panel, borderTopRightRadius: tokens.radius.panel }
                : { borderRadius: tokens.radius.panel, maxWidth: isTV ? 820 : 560 },
            ]}
          >
            <Text style={[styles.modalTitle, isTV && { fontSize: 30 }]}>{t('settingsScreen.autoLaunchInterface')}</Text>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {showOptions.map((option, index) => {
                const selected = autoLaunchInterface === option.id;
                const tile = isTV ? 56 : 44;
                const Icon = LAUNCH_ICONS[option.id] || Prohibit;
                const rowRadius = isTV ? Math.round(tokens.radius.card * 1.25) : tokens.radius.card;
                const rowStyle = [styles.modalOption, { borderRadius: rowRadius }, isTV && { padding: 18 }] as ViewStyle[];
                const rowBody = (
                  <>
                    <View
                      style={{
                        width: tile,
                        height: tile,
                        borderRadius: tile / 2,
                        backgroundColor: option.id === 'none' ? tokens.color.surface2 : option.color,
                        justifyContent: 'center',
                        alignItems: 'center',
                        marginRight: isTV ? 18 : 14,
                      }}
                    >
                      <Icon size={isTV ? 30 : 24} color={option.id === 'none' ? tokens.color.inkDim : tokens.color.ground} weight="bold" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalOptionTitle, isTV && { fontSize: 24 }]}>{option.title}</Text>
                      <Text style={[styles.modalOptionDescription, isTV && { fontSize: 20, lineHeight: 26 }]}>{option.description}</Text>
                    </View>
                    {selected && <Check size={isTV ? 30 : 24} color={tokens.color.accent} weight="bold" />}
                  </>
                );

                if (isTV) {
                  return (
                    <TVFocusable
                      key={option.id}
                      onPress={() => handleAutoLaunchSelect(option.id)}
                      hasTVPreferredFocus={index === 0}
                      focusRadius={rowRadius}
                      style={rowStyle}
                    >
                      {rowBody}
                    </TVFocusable>
                  );
                }

                return (
                  <PressScale key={option.id} style={rowStyle} onPress={() => handleAutoLaunchSelect(option.id)}>
                    {rowBody}
                  </PressScale>
                );
              })}
            </ScrollView>

            <View style={styles.modalClose}>
              <PillButton label={t('common.cancel')} onPress={() => setShowLaunchPicker(false)} />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmationModal
        visible={showClearHistoryConfirm}
        title={t('modals.clearHistory.title')}
        message={t('modals.clearHistory.message')}
        confirmText={t('connectionHistory.clear')}
        cancelText={t('common.cancel')}
        confirmStyle="destructive"
        icon="trash-outline"
        onConfirm={confirmClearHistory}
        onCancel={() => setShowClearHistoryConfirm(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  settingSwitch: {
    ...Platform.select({ ios: { width: 51, height: 31 } }), // iOS old arch release: pin Switch footprint (see #11)
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  modalOverlayPhone: {
    justifyContent: 'flex-end',
  },
  modalOverlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: tokens.color.surface,
    width: '100%',
    maxHeight: '85%',
    padding: 20,
    paddingBottom: 28,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginBottom: 14,
    marginHorizontal: 4,
  },
  modalList: {
    flexGrow: 0,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 8,
    backgroundColor: tokens.color.surface2,
  },
  modalOptionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: tokens.color.ink,
  },
  modalOptionDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: tokens.color.inkDim,
    marginTop: 2,
  },
  modalClose: {
    marginTop: 8,
  },
  phoneContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

export default SettingsScreen;
