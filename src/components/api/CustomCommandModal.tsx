import React, { useState } from 'react'
import { Animated, Modal, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { X } from 'phosphor-react-native'
import { tokens } from '../../theme/tokens'
import PillButton from '../PillButton'
import PressScale from '../PressScale'
import RunButton from './RunButton'
import { useShake } from './useShake'
import { useFreeShowApi } from '../../hooks/useFreeShowApi'
import { useApiFavorites } from '../../hooks/useApiFavorites'

interface Props {
  visible: boolean
  onClose: () => void
  onSaved?: () => void
}

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput)

const CustomCommandModal: React.FC<Props> = ({ visible, onClose, onSaved }) => {
  const { send, isSending, lastResponse, connected } = useFreeShowApi()
  const { addFavorite } = useApiFavorites()
  const [text, setText] = useState('')

  const [runError, setRunError] = useState<string | null>(null)
  const [shakeToken, setShakeToken] = useState(0)
  const shake = useShake(shakeToken)

  const fail = (message: string) => {
    setRunError(message)
    setShakeToken(n => n + 1)
    return false
  }

  const handleRun = async (): Promise<boolean> => {
    const raw = text.trim()
    if (!raw) return fail('Enter an action id or a JSON payload first.')
    if (!connected) {
      setRunError('Not connected to FreeShow. Reconnect and try again.')
      return false
    }
    let action = raw
    let rest: Record<string, any> = {}
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || !parsed.action) return fail('The JSON needs an "action" value.')
        const { action: a, ...others } = parsed
        action = a
        rest = others
      } catch {
        return fail("That JSON isn't valid. Check the brackets and quotes.")
      }
    }
    try {
      setRunError(null)
      await send(action, rest)
      return true
    } catch {
      setRunError("Couldn't run this command. Try again.")
      return false
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: tokens.color.ground }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
          <Text style={{ flex: 1, color: tokens.color.ink, fontSize: 22, fontWeight: 'bold', paddingRight: 12 }}>Custom command</Text>
          <PressScale onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Close">
            <X size={22} color={tokens.color.ink} weight="bold" />
          </PressScale>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
          <Text style={{ color: tokens.color.inkDim, fontSize: 15, marginBottom: 8 }}>Enter an action id or a full JSON payload.</Text>
          <AnimatedTextInput
            value={text}
            onChangeText={value => {
              setText(value)
              if (runError) setRunError(null)
            }}
            placeholder='e.g. next_slide or {"action":"get_shows"}'
            placeholderTextColor={tokens.color.inkFaint}
            multiline
            style={[{ minHeight: 120, backgroundColor: tokens.color.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, color: tokens.color.ink, fontSize: 15, textAlignVertical: 'top', borderWidth: 1, borderColor: runError ? tokens.color.danger : 'transparent'}, shake] as any}
          />
          {!!runError && <Text style={{ color: tokens.color.danger, fontSize: 14, marginTop: 8 }}>{runError}</Text>}

          <View style={{ marginTop: 16, borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, padding: 16 }}>
            <Text style={{ color: tokens.color.inkDim, fontSize: 15, fontWeight: 'bold', marginBottom: 8 }}>Last response</Text>
            <Text style={{ color: tokens.color.ink, fontSize: 13, lineHeight: 18 }}>
              {lastResponse ? (typeof lastResponse === 'string' ? lastResponse : JSON.stringify(lastResponse, null, 2)) : 'No response yet'}
            </Text>
          </View>
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 12, padding: 16 }}>
          <PillButton
            row
            label="Save to favorites"
            disabled={!text.trim()}
            onPress={async () => {
              if (text.trim()) {
                await addFavorite({ type: 'custom', payload: text.trim() })
                onSaved && onSaved()
                onClose()
              }
            }}
          />
          <RunButton label="Run" onRun={handleRun} disabled={isSending} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

export default CustomCommandModal
