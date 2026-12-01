import type { Icon } from 'phosphor-react-native';
import React from 'react';
import { Text, View } from 'react-native';

import { tokens } from '../theme/tokens';
import FadeIn from './FadeIn';
import PillButton from './PillButton';

/** Calm empty / error / offline state: icon, one title, one line of help, optional actions. */
const StateView: React.FC<{
  icon: Icon;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}> = ({ icon: IconComponent, title, body, actionLabel, onAction, secondaryLabel, onSecondary }) => (
  <FadeIn style={{ alignItems: 'center', paddingHorizontal: 32, gap: 12 }}>
    <View
      style={{
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: tokens.color.surface2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <IconComponent size={32} color={tokens.color.inkDim} weight="duotone" />
    </View>
    <Text style={{ fontSize: 20, fontWeight: '700', color: tokens.color.ink, textAlign: 'center' }}>{title}</Text>
    {!!body && <Text style={{ fontSize: 15, color: tokens.color.inkDim, textAlign: 'center' }}>{body}</Text>}
    {(actionLabel || secondaryLabel) && (
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        {!!secondaryLabel && !!onSecondary && <PillButton label={secondaryLabel} onPress={onSecondary} />}
        {!!actionLabel && !!onAction && <PillButton label={actionLabel} onPress={onAction} kind="primary" />}
      </View>
    )}
  </FadeIn>
);

export default StateView;
