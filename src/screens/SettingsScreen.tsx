import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { CaretRight } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmationModal from '../components/ConfirmationModal';
import TVFocusable from '../components/TVFocusable';
import { configService } from '../config/AppConfig';
import { useSettings } from '../contexts';
import { FreeShowTheme } from '../theme/FreeShowTheme';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { getDeviceType, getWideLayout, isPhoneLayout } from '../utils/navigationUtils';
import ScreenTitle from '../components/ScreenTitle';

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

  return (
    <TouchableOpacity
      style={rowStyle}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
    >
      {content}
    </TouchableOpacity>
  );
};

const Group: React.FC<{ label: string; children?: React.ReactNode; scale?: number; tv?: boolean }> = ({
  label,
  children,
  scale = 1,
  tv = false,
}) => {
  const items = React.Children.toArray(children);
  const radius = Math.round(tokens.radius.card * scale);

  return (
    <View style={{ marginTop: Math.round(22 * scale) }}>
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
    </View>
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
      color: FreeShowTheme.colors.textSecondary,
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

          <Group tv={tv} label={t('settingsScreen.groupScreen')} scale={scale}>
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
            <Group tv={tv} label={t('settingsScreen.groupWhenYouConnect')} scale={scale}>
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

          <Group tv={tv} label={t('settingsScreen.groupComputers')} scale={scale}>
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
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              isTV && { maxWidth: 820, borderRadius: Math.round(tokens.radius.panel * 1.5) },
            ]}
          >
            <View style={[styles.modalHeader, isTV && { padding: 26, paddingBottom: 18 }]}>
              <Text style={[styles.modalTitle, isTV && { fontSize: 27 }]} numberOfLines={1}>
                {t('settingsScreen.autoLaunchInterface')}
              </Text>

              {isTV ? (
                <TVFocusable
                  onPress={() => setShowLaunchPicker(false)}
                  focusRadius={27}
                  style={[styles.modalCloseButton, { width: 54, height: 54, borderRadius: 27 }]}
                >
                  <Ionicons name="close" size={28} color={tokens.color.inkDim} />
                </TVFocusable>
              ) : (
                <TouchableOpacity style={styles.modalCloseButton} onPress={() => setShowLaunchPicker(false)} activeOpacity={0.8}>
                  <Ionicons name="close" size={20} color={tokens.color.inkDim} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={[styles.modalList, isTV && { maxHeight: 560 }]} showsVerticalScrollIndicator={false}>
              {showOptions.map((option, index) => {
                const selected = autoLaunchInterface === option.id;
                const optionBody = (
                  <>
                    <View style={{ marginRight: isTV ? 18 : 12 }}>
                      <View
                        style={[
                          styles.optionIconBg,
                          isTV && { width: 54, height: 54, borderRadius: 16 },
                        ]}
                      >
                        <Ionicons name={option.icon as any} size={isTV ? 30 : 20} color={option.color} />
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.modalOptionTitle,
                          isTV && { fontSize: 24, marginBottom: 3 },
                        ]}
                      >
                        {option.title}
                      </Text>
                      <Text
                        style={[
                          styles.modalOptionDescription,
                          isTV && { fontSize: 20, lineHeight: 26 },
                        ]}
                      >
                        {option.description}
                      </Text>
                    </View>
                    {selected && (
                      <View style={styles.checkmarkContainer}>
                        <Ionicons name="checkmark" size={isTV ? 28 : 20} color={tokens.color.accent} />
                      </View>
                    )}
                  </>
                );

                const optionStyle = [
                  styles.modalOption,
                  isTV && { padding: 16, marginVertical: 6, borderRadius: 20 },
                  selected && styles.modalOptionSelected,
                ].filter(Boolean) as ViewStyle[];

                if (isTV) {
                  return (
                    <TVFocusable
                      key={option.id}
                      onPress={() => handleAutoLaunchSelect(option.id)}
                      hasTVPreferredFocus={index === 0}
                      focusRadius={20}
                      style={optionStyle}
                    >
                      {optionBody}
                    </TVFocusable>
                  );
                }

                return (
                  <TouchableOpacity
                    key={option.id}
                    style={optionStyle}
                    onPress={() => handleAutoLaunchSelect(option.id)}
                    activeOpacity={0.7}
                  >
                    {optionBody}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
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
  container: {
    flex: 1,
  },
  safeAreaContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  animatedContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: FreeShowTheme.colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: FreeShowTheme.spacing.lg,
    paddingTop: FreeShowTheme.spacing.md,
    paddingBottom: FreeShowTheme.spacing.xxxl,
    flexGrow: 1,
  },
  scrollContentWithFloatingNav: {
    paddingHorizontal: FreeShowTheme.spacing.lg,
    paddingTop: FreeShowTheme.spacing.md,
    paddingBottom: 120,
    flexGrow: 1,
  },
  header: {
    paddingHorizontal: 0,
    paddingBottom: 20,
    gap: 16,
  },
  brandCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  brandGradient: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(240, 0, 140, 0.15)',
    borderRadius: 16,
    gap: 16,
  },
  titleSection: {
    flex: 1,
    gap: 4,
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: 40,
    height: 40,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: 'white',
    letterSpacing: -0.5,
  },
  titleTablet: {
    fontSize: 28,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.6)',
    letterSpacing: 0.2,
  },
  subtitleTablet: {
    fontSize: 15,
  },

  spacer: {
    height: FreeShowTheme.spacing.md + 4,
  },

  settingsCard: {
    backgroundColor: FreeShowTheme.colors.primaryDarker,
    borderRadius: 16,
    padding: FreeShowTheme.spacing.md + 4,
    // marginBottom: FreeShowTheme.spacing.sm,
    borderWidth: 1,
    borderColor: FreeShowTheme.colors.primaryLighter + '40',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  sectionSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: FreeShowTheme.spacing.md,
    paddingHorizontal: FreeShowTheme.spacing.md,
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: FreeShowTheme.colors.primaryLighter,
    opacity: 0.3,
  },
  separatorText: {
    fontSize: FreeShowTheme.fontSize.xs,
    fontWeight: '800',
    color: FreeShowTheme.colors.textSecondary,
    letterSpacing: 2,
    marginHorizontal: FreeShowTheme.spacing.lg,
    textTransform: 'uppercase',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: FreeShowTheme.spacing.md + 2,
    paddingHorizontal: FreeShowTheme.spacing.sm,
    marginHorizontal: -FreeShowTheme.spacing.sm,
    borderRadius: 12,
    minHeight: 56,
  },
  settingInfo: {
    flex: 1,
    marginRight: FreeShowTheme.spacing.lg,
  },
  settingSwitch: {
    ...Platform.select({ ios: { width: 51, height: 31 } }), // iOS old arch release: pin Switch footprint (see #11)
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: FreeShowTheme.colors.secondary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: FreeShowTheme.spacing.md,
  },
  settingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: FreeShowTheme.spacing.xs,
  },
  settingTitle: {
    fontSize: FreeShowTheme.fontSize.md,
    fontWeight: '600',
    color: FreeShowTheme.colors.text,
    letterSpacing: -0.2,
  },
  settingDescription: {
    fontSize: FreeShowTheme.fontSize.sm,
    color: FreeShowTheme.colors.textSecondary,
    lineHeight: 20,
    opacity: 0.8,
  },
  pickerButton: {
    backgroundColor: FreeShowTheme.colors.primaryLighter + '20',
    borderRadius: 12,
    paddingVertical: FreeShowTheme.spacing.sm,
    paddingHorizontal: FreeShowTheme.spacing.md,
    minWidth: 120,
    borderWidth: 1,
    borderColor: FreeShowTheme.colors.primaryLighter + '40',
  },
  pickerButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerIcon: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: FreeShowTheme.colors.primaryLighter + '30',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: FreeShowTheme.spacing.sm,
  },
  pickerButtonText: {
    fontSize: FreeShowTheme.fontSize.sm,
    fontWeight: '600',
    color: FreeShowTheme.colors.text,
    flex: 1,
  },
  actionIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: FreeShowTheme.colors.secondary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalContent: {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.card,
    width: '100%',
    maxHeight: '65%',
    borderWidth: 1,
    borderColor: tokens.color.line,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.line,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: tokens.color.ink,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: tokens.color.surface2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalList: {
    maxHeight: 350,
    paddingHorizontal: 8,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginVertical: 4,
    borderRadius: 16,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  modalOptionSelected: {
    backgroundColor: tokens.color.surface2,
    borderColor: tokens.color.accent,
  },
  modalOptionIcon: {
    marginRight: 12,
  },
  optionIconBg: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: tokens.color.surface2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOptionInfo: {
    flex: 1,
  },
  modalOptionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: tokens.color.ink,
    marginBottom: 2,
  },
  modalOptionDescription: {
    fontSize: 13,
    color: tokens.color.inkDim,
    lineHeight: 18,
  },
  checkmarkContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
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
  },
  phoneSubtitle: {
    fontSize: 14,
    color: tokens.color.inkDim,
    marginHorizontal: 4,
    marginTop: 4,
    marginBottom: 6,
  },
  group: {
    marginTop: 22,
  },
  groupLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: tokens.color.inkDim,
    marginHorizontal: 4,
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: tokens.radius.card,
    backgroundColor: tokens.color.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
  },
  rowText: {
    flex: 1,
    paddingRight: 12,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: tokens.color.ink,
  },
  rowTitleDanger: {
    color: tokens.color.danger,
  },
  rowDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: tokens.color.inkDim,
    marginTop: 2,
  },
  rowControl: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  rowValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 150,
  },
  rowValueText: {
    fontSize: 15,
    color: tokens.color.inkDim,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: tokens.color.line,
    marginLeft: 16,
    marginRight: 16,
  },
  footer: {
    marginTop: 28,
    textAlign: 'center',
    fontSize: 13,
    color: tokens.color.inkFaint,
  },
});

export default SettingsScreen;
