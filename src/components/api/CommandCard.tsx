import React, { useEffect, useRef } from 'react'
import { Animated, View, Text } from 'react-native'
import { Check, Star } from 'phosphor-react-native'
import { motion } from '../../theme/motion'
import { tokens } from '../../theme/tokens'
import { ApiCommandDef } from '../../services/api/apiSchema'
import { getDeviceType } from '../../utils/navigationUtils'
import PressScale from '../PressScale'
import TVFocusable from '../TVFocusable'

interface Props {
  command: ApiCommandDef
  isFavorite: boolean
  onToggleFavorite: (id: string) => void
  onPress: (id: string) => void
  /** Briefly true after the command ran: shows a Check. */
  done?: boolean
}

/** One command row. The screen draws the grouped surface card around the rows (TV rows carry their own surface). */
const CommandCard: React.FC<Props> = ({ command, isFavorite, onToggleFavorite, onPress, done = false }) => {
  const doneFade = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(doneFade, { toValue: done ? 1 : 0, duration: motion.duration.fast, useNativeDriver: true }).start()
  }, [done, doneFade])
  const hasParams = !!command.params && Object.keys(command.params).length > 0
  const isTV = getDeviceType().isTV

  const main = (
    <View style={{ flex: 1, paddingRight: 8 }}>
      <Text style={{ color: tokens.color.ink, fontSize: 16, fontWeight: 'bold' }}>{command.label}</Text>
      {hasParams && <Text style={{ color: tokens.color.inkDim, marginTop: 2, fontSize: 13 }}>Needs input</Text>}
      <Animated.View style={{ opacity: doneFade }} pointerEvents="none">
        <Check size={20} weight="bold" color={tokens.color.ink} />
      </Animated.View>
    </View>
  )
  const mainStyle = {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: isTV ? 16 : 0,
    ...(isTV && { borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface }),
  }
  const star = (
    <Star size={22} color={isFavorite ? tokens.color.accent : tokens.color.inkFaint} weight={isFavorite ? 'fill' : 'bold'} />
  )

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: isTV ? 10 : 0, paddingHorizontal: isTV ? 0 : 16 }}>
      {isTV ? (
        <TVFocusable onPress={() => onPress(command.id)} focusRadius={tokens.radius.card} style={mainStyle} containerStyle={{ flex: 1 }}>
          {main}
        </TVFocusable>
      ) : (
        <PressScale onPress={() => onPress(command.id)} style={mainStyle} accessibilityRole="button" accessibilityLabel={command.label}>
          {main}
        </PressScale>
      )}
      {isTV ? (
        <TVFocusable onPress={() => onToggleFavorite(command.id)} focusRadius={22} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' }}>
          {star}
        </TVFocusable>
      ) : (
        <PressScale onPress={() => onToggleFavorite(command.id)} hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }} accessibilityRole="button" accessibilityLabel="Favorite">
          {star}
        </PressScale>
      )}
    </View>
  )
}

export default CommandCard
