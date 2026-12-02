import { PencilSimple, Trash } from 'phosphor-react-native';
import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectionHistory } from '../repositories';
import { tokens } from '../theme/tokens';
import PressScale from './PressScale';
import SheetModal from './SheetModal';

interface ConnectionActionSheetProps {
  /** The saved computer being managed; null closes the sheet. */
  item: ConnectionHistory | null;
  onClose: () => void;
  onRename: (item: ConnectionHistory) => void;
  onRemove: (item: ConnectionHistory) => void;
}

/** Touch and hold on a recent computer: rename or remove it, in the app's own sheet. */
const ConnectionActionSheet: React.FC<ConnectionActionSheetProps> = ({ item: requested, onClose, onRename, onRemove }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Keep the last computer while the sheet slides away, so closing doesn't blank its content first.
  const last = useRef<ConnectionHistory | null>(requested);
  if (requested) last.current = requested;
  const item = requested ?? last.current;

  const run = (action: (item: ConnectionHistory) => void) => {
    if (!item) return;
    onClose();
    action(item);
  };

  return (
    <SheetModal visible={!!requested} onClose={onClose} style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
      <View style={styles.handle} />
      {item && (
        <>
          <Text style={styles.title} numberOfLines={1}>
            {item.nickname || item.host}
          </Text>
          {!!item.nickname && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {item.host}
            </Text>
          )}
          <View style={styles.actions}>
            <PressScale style={styles.row} onPress={() => run(onRename)} hasTVPreferredFocus accessibilityRole="button" accessibilityLabel={t('connectScreen.rename')}>
              <PencilSimple size={24} color={tokens.color.ink} weight="bold" />
              <Text style={styles.label}>{t('connectScreen.rename')}</Text>
            </PressScale>
            <PressScale style={styles.row} onPress={() => run(onRemove)} accessibilityRole="button" accessibilityLabel={t('connectScreen.remove')}>
              <Trash size={24} color={tokens.color.danger} weight="bold" />
              <Text style={[styles.label, { color: tokens.color.danger }]}>{t('connectScreen.remove')}</Text>
            </PressScale>
          </View>
        </>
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
  title: { fontSize: 24, fontWeight: '700', color: tokens.color.ink },
  subtitle: { fontSize: 16, fontWeight: '600', color: tokens.color.inkDim, marginTop: 2 },
  actions: { gap: 10, marginTop: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 20, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surface },
  label: { fontSize: 16, fontWeight: '700', color: tokens.color.ink },
});

export default ConnectionActionSheet;
