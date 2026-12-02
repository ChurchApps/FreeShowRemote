import { Check, MagnifyingGlass, X } from 'phosphor-react-native'
import React from 'react'
import { Text, TextInput, View } from 'react-native'
import { tokens } from '../../theme/tokens'
import { getDeviceType } from '../../utils/navigationUtils'
import PressScale from '../PressScale'
import TVFocusable from '../TVFocusable'

/** Press target that is a focusable surface on TV and a press-scale button elsewhere. */
export const Tap: React.FC<{
  onPress: () => void
  onLongPress?: () => void
  label: string
  disabled?: boolean
  style: object
  children: React.ReactNode
}> = ({ onPress, onLongPress, label, disabled, style, children }) =>
  getDeviceType().isTV ? (
    <TVFocusable onPress={onPress} onLongPress={onLongPress} disabled={disabled} focusRadius={tokens.radius.card} style={style}>
      {children}
    </TVFocusable>
  ) : (
    <PressScale onPress={onPress} onLongPress={onLongPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={[style, disabled && { opacity: 0.4 }]}>
      {children}
    </PressScale>
  )

const TILE_HEIGHT = 76

/** One tap runs a pinned command. A check replaces the star-dot for a moment so the tap clearly landed. */
export const FavoriteTile: React.FC<{ label: string; hint?: string; done: boolean; onPress: () => void; onLongPress: () => void }> = ({
  label,
  hint,
  done,
  onPress,
  onLongPress,
}) => (
  <Tap
    label={label}
    onPress={onPress}
    onLongPress={onLongPress}
    style={{ flex: 1, minHeight: TILE_HEIGHT, borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, padding: 14, justifyContent: 'center' }}
  >
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={{ fontSize: 16, fontWeight: '700', color: tokens.color.ink }}>
          {label}
        </Text>
        {!!hint && (
          <Text numberOfLines={1} style={{ fontSize: 12, color: tokens.color.inkDim, marginTop: 2 }}>
            {hint}
          </Text>
        )}
      </View>
      <View style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
        {done ? <Check size={20} weight="bold" color={tokens.color.accent} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.color.accent }} />}
      </View>
    </View>
  </Tap>
)

/** A category as a card: icon, plain name, how many commands it holds. */
export const CategoryCard: React.FC<{ name: string; count?: number; icon: React.ReactNode; disabled?: boolean; onPress: () => void }> = ({
  name,
  count,
  icon,
  disabled,
  onPress,
}) => (
  <Tap
    label={name}
    onPress={onPress}
    disabled={disabled}
    style={{ flex: 1, minHeight: 96, borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, padding: 14, justifyContent: 'space-between' }}
  >
    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
    <View>
      <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: tokens.color.ink }}>
        {name}
      </Text>
      {count !== undefined && <Text style={{ fontSize: 12, color: tokens.color.inkDim, marginTop: 2 }}>{count} commands</Text>}
    </View>
  </Tap>
)

export const SearchField: React.FC<{ value: string; onChange: (next: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <View
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      height: 48,
      borderRadius: tokens.radius.pill,
      backgroundColor: tokens.color.surface,
      paddingHorizontal: 16,
      gap: 10,
    }}
  >
    <MagnifyingGlass size={18} color={tokens.color.inkFaint} weight="bold" />
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={tokens.color.inkFaint}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      style={{ flex: 1, color: tokens.color.ink, fontSize: 16, paddingVertical: 0 }}
    />
    {value.length > 0 && (
      <PressScale onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10}>
        <X size={18} color={tokens.color.inkDim} weight="bold" />
      </PressScale>
    )}
  </View>
)

/** Section heading used on the API screen. */
export const SectionLabel: React.FC<{ children: string }> = ({ children }) => (
  <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', color: tokens.color.inkFaint, marginHorizontal: 4, marginBottom: 10 }}>
    {children}
  </Text>
)
