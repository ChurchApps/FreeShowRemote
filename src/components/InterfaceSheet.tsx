import * as Clipboard from 'expo-clipboard';
import { Check, Copy, Eye, EyeSlash, GlobeSimple, MinusCircle, X } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { configService } from '../config/AppConfig';
import { useConnection } from '../contexts';
import { useFreeShowApiSettings } from '../hooks/useFreeShowApi';
import { tokens } from '../theme/tokens';
import { ShowOption } from '../types';
import { useKeyboardInset } from './KeyboardInset';
import PillButton from './PillButton';
import PressScale from './PressScale';
import SheetModal from './SheetModal';

interface InterfaceSheetProps {
  /** The interface being edited; null closes the sheet. */
  show: ShowOption | null;
  onClose: () => void;
  /** Called with a message when something goes wrong that the sheet can't show inline. */
  onError?: (message: string) => void;
}

/**
 * One place to manage an interface: change its port, turn it on (default port) or off, copy its address.
 * Opened by a long press on an interface anywhere in the app.
 */
const InterfaceSheet: React.FC<InterfaceSheetProps> = ({ show: requested, onClose, onError }) => {
  // Keep the last interface while the sheet slides away, so closing doesn't blank its content first.
  const lastShow = React.useRef<ShowOption | null>(requested);
  if (requested) lastShow.current = requested;
  const show = requested ?? lastShow.current;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  const { state, actions } = useConnection();
  const { hasSavedPassword, forgetPassword, savePassword } = useFreeShowApiSettings();
  const [passwordDraft, setPasswordDraft] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { connectionHost, currentShowPorts } = state;
  const ports = (currentShowPorts ?? {}) as unknown as Record<string, number>;
  const defaults = configService.getDefaultShowPorts() as unknown as Record<string, number>;

  const id = show?.id ?? '';
  const livePort = ports[id] ?? 0;
  const enabled = livePort > 0;
  const defaultPort = String(defaults[id] ?? '');
  const [draft, setDraft] = useState('');
  const [focusedField, setFocusedField] = useState<'port' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (show) {
      setDraft(String(ports[show.id] || defaults[show.id] || ''));
      setError(null);
      setPasswordDraft('');
      setShowPassword(false);
    }
    // Reset only when a different interface is opened.
  }, [show?.id]);

  if (!show) return null;
  const open = !!requested;

  const url = connectionHost && enabled ? `http://${connectionHost}:${livePort}` : null;
  const dirty = draft.trim() !== String(livePort || '');

  const write = async (next: Record<string, number>) => {
    try {
      await actions.updateShowPorts(next as typeof currentShowPorts & object);
      return true;
    } catch {
      onError?.(t(enabled ? 'errors.failedToDisableInterface' : 'errors.failedToEnableInterface'));
      return false;
    }
  };

  const commitPassword = () => {
    if (!passwordDraft.trim()) return;
    savePassword(passwordDraft);
    setPasswordDraft('');
    Keyboard.dismiss();
  };

  const save = async () => {
    const port = parseInt(draft, 10);
    if (isNaN(port) || port < 1 || port > 65535) {
      setError(t('modals.enableInterface.invalidPort'));
      return;
    }
    setError(null);
    Keyboard.dismiss();
    if (await write({ ...ports, [id]: port })) {
      if (!enabled) onClose();
    }
  };

  const disable = async () => {
    const next = { ...ports, [id]: 0 };
    if (!Object.values(next).some(p => p > 0)) {
      setError(t('modals.disableInterface.cannotDisableMessage'));
      return;
    }
    if (await write(next)) onClose();
  };

  const copy = async () => {
    if (!url) return;
    await Clipboard.setStringAsync(url);
    onClose();
  };

  const openBrowser = async () => {
    if (!url) return;
    try {
      await Linking.openURL(url);
      onClose();
    } catch {
      onError?.(t('errors.failedToOpenUrl'));
    }
  };

  return (
    <SheetModal visible={open} onClose={onClose} style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 16) + keyboard }]}>
      <View style={styles.handle} />

      <View style={styles.header}>
        <View style={styles.titleBox}>
          <Text style={styles.title}>{t(`interfaces.${show.id}.title`, { defaultValue: show.title })}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {enabled ? `${connectionHost}:${livePort}` : t('connectScreen.off')}
          </Text>
        </View>
        {enabled && (
          <View style={styles.headerActions}>
            <PressScale style={styles.iconButton} onPress={copy} accessibilityRole="button" accessibilityLabel="Copy URL to clipboard">
              <Copy size={20} color={tokens.color.ink} weight="bold" />
            </PressScale>
            <PressScale style={styles.iconButton} onPress={openBrowser} accessibilityRole="button" accessibilityLabel="Open in browser">
              <GlobeSimple size={20} color={tokens.color.ink} weight="bold" />
            </PressScale>
          </View>
        )}
      </View>

      <View style={styles.group}>
        <View style={[styles.row, focusedField === 'port' && styles.rowFocused]}>
          <Text style={styles.portLabel}>{t('compactPopup.port')}</Text>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={text => {
              setDraft(text.replace(/[^0-9]/g, ''));
              setError(null);
            }}
            placeholder={defaultPort}
            placeholderTextColor={tokens.color.inkFaint}
            keyboardType="number-pad"
            maxLength={5}
            returnKeyType="done"
            onSubmitEditing={save}
            selectTextOnFocus
            onFocus={() => setFocusedField('port')}
            onBlur={() => setFocusedField(null)}
            accessibilityLabel={t('compactPopup.port')}
          />
          <View style={styles.slot}>
            {(dirty || !enabled) && enabled && (
              <PressScale style={styles.saveButton} onPress={save} accessibilityRole="button" accessibilityLabel="Save port">
                <Check size={20} color="#ffffff" weight="bold" />
              </PressScale>
            )}
          </View>
        </View>

        {id === 'api' && enabled && (
          <>
            <View style={styles.divider} />
            <View style={[styles.row, focusedField === 'password' && styles.rowFocused]}>
              <Text style={styles.portLabel}>Password</Text>
              <TextInput
                style={styles.input}
                value={passwordDraft}
                onChangeText={setPasswordDraft}
                placeholder={hasSavedPassword ? 'Saved' : 'None'}
                placeholderTextColor={tokens.color.inkFaint}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={commitPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                accessibilityLabel="API password"
              />
              <View style={styles.slot}>
                {passwordDraft.trim() ? (
                  <PressScale style={styles.saveButton} onPress={commitPassword} accessibilityRole="button" accessibilityLabel="Save password">
                    <Check size={20} color="#ffffff" weight="bold" />
                  </PressScale>
                ) : hasSavedPassword ? (
                  <PressScale style={styles.eyeButton} onPress={forgetPassword} accessibilityRole="button" accessibilityLabel="Forget saved password">
                    <X size={20} color={tokens.color.inkDim} weight="bold" />
                  </PressScale>
                ) : (
                  <PressScale style={styles.eyeButton} onPress={() => setShowPassword(v => !v)} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeSlash size={20} color={tokens.color.inkDim} weight="bold" /> : <Eye size={20} color={tokens.color.inkDim} weight="bold" />}
                  </PressScale>
                )}
              </View>
            </View>
          </>
        )}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <View style={{ height: 16 }} />

      {enabled ? (
        <PressScale style={styles.actionRow} onPress={disable} accessibilityRole="button" hasTVPreferredFocus>
          <MinusCircle size={24} color={tokens.color.ink} weight="bold" />
          <Text style={styles.actionLabel}>{t('compactPopup.disableInterface')}</Text>
        </PressScale>
      ) : (
        <PillButton label={t('compactPopup.enableInterface')} onPress={save} kind="primary" hasTVPreferredFocus />
      )}
    </SheetModal>
  );
};

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: tokens.color.surface2,
    borderTopLeftRadius: tokens.radius.panel,
    borderTopRightRadius: tokens.radius.panel,
    paddingHorizontal: 24,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: tokens.color.line, alignSelf: 'center', marginTop: 12, marginBottom: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  titleBox: { flex: 1 },
  title: { fontSize: 24, fontWeight: '700', color: tokens.color.ink },
  subtitle: { fontSize: 16, fontWeight: '600', color: tokens.color.inkDim, marginTop: 2 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: { width: 44, height: 44, borderRadius: tokens.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color.surface },
  group: { borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingLeft: 20, paddingRight: 6 },
  rowFocused: { backgroundColor: 'rgba(255,255,255,0.06)' },
  slot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, marginHorizontal: 20, backgroundColor: 'rgba(255,255,255,0.07)' },
  error: { fontSize: 13, color: tokens.color.danger, marginTop: 8, marginHorizontal: 8 },
  portRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingLeft: 20, paddingRight: 6, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surface },
  portLabel: { fontSize: 16, fontWeight: '700', color: tokens.color.inkDim },
  input: { flex: 1, height: 52, fontSize: 18, fontWeight: '700', color: tokens.color.ink, textAlign: 'right', paddingHorizontal: 8 },
  eyeButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  saveButton: { width: 44, height: 44, borderRadius: tokens.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color.accent },
  hint: { fontSize: 13, color: tokens.color.inkFaint, marginTop: 8, marginBottom: 16, marginHorizontal: 8, minHeight: 18 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 20, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surface },
  actionLabel: { fontSize: 16, fontWeight: '700', color: tokens.color.ink },
});

export default InterfaceSheet;
