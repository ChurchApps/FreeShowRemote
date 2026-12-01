import React, { useMemo, useState } from 'react'
import { Modal, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Clipboard from 'expo-clipboard'
import { X } from 'phosphor-react-native'
import { tokens } from '../../theme/tokens'
import CommandForm from './CommandForm'
import PillButton from '../PillButton'
import PressScale from '../PressScale'
import RunButton from './RunButton'
import { ApiCommandDef } from '../../services/api/apiSchema'
import { useFreeShowApi } from '../../hooks/useFreeShowApi'
import { useApiFavorites } from '../../hooks/useApiFavorites'

interface Props {
  visible: boolean
  onClose: () => void
  command: ApiCommandDef
  onSaved?: () => void
}

const APICommandModal: React.FC<Props> = ({ visible, onClose, command, onSaved }) => {
  const { send, isSending, lastResponse, connected } = useFreeShowApi()
  const { addFavorite } = useApiFavorites()
  const [values, setValues] = useState<Record<string, any>>({})
  const [copied, setCopied] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [invalidKeys, setInvalidKeys] = useState<string[]>([])
  const [shakeToken, setShakeToken] = useState(0)

  const handleRun = async (): Promise<boolean> => {
    const params = command.params || {}
    const missing = Object.entries(params)
      .filter(([key, schema]) => schema.required && (values[key] === undefined || values[key] === ''))
      .map(([key]) => key)
    if (missing.length) {
      setInvalidKeys(missing)
      setShakeToken(n => n + 1)
      setRunError('Fill in the highlighted fields first.')
      return false
    }
    if (!connected) {
      setRunError('Not connected to FreeShow. Reconnect and try again.')
      return false
    }
    try {
      setInvalidKeys([])
      setRunError(null)
      await send(command.id, values)
      return true
    } catch {
      setRunError("Couldn't run this command. Try again.")
      return false
    }
  }

  const canRun = useMemo(() => {
    const params = command.params || {}
    return Object.entries(params).every(([key, schema]) => !schema.required || (values[key] !== undefined && values[key] !== ''))
  }, [command, values])

  const responseText = lastResponse ? (typeof lastResponse === 'string' ? lastResponse : JSON.stringify(lastResponse, null, 2)) : ''

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: tokens.color.ground }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
          <Text style={{ flex: 1, color: tokens.color.ink, fontSize: 22, fontWeight: 'bold', paddingRight: 12 }}>{command.label}</Text>
          <PressScale onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Close">
            <X size={22} color={tokens.color.ink} weight="bold" />
          </PressScale>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
          {!!command.params && (
            <CommandForm
              command={command}
              values={values}
              onChange={(key, value) => {
                setValues(prev => ({ ...prev, [key]: value }))
                setInvalidKeys(prev => prev.filter(k => k !== key))
              }}
              invalidKeys={invalidKeys}
              shakeToken={shakeToken}
            />
          )}
          <View style={{ borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, color: tokens.color.inkDim, fontSize: 15, fontWeight: 'bold' }}>Last response</Text>
              <PressScale
                onPress={async () => {
                  if (!responseText) return
                  await Clipboard.setStringAsync(responseText)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 900)
                }}
                disabled={!lastResponse}
                style={{ opacity: lastResponse ? 1 : 0.4, paddingVertical: 6, paddingHorizontal: 8 }}
              >
                <Text style={{ color: tokens.color.ink, fontWeight: 'bold' }}>Copy</Text>
              </PressScale>
            </View>
            <Text style={{ color: tokens.color.ink, fontSize: 13, lineHeight: 18, marginTop: 8 }}>{responseText || 'No response yet'}</Text>
          </View>
        </ScrollView>

        {!!runError && <Text style={{ color: tokens.color.danger, fontSize: 14, paddingHorizontal: 16 }}>{runError}</Text>}
        <View style={{ flexDirection: 'row', gap: 12, padding: 16 }}>
          <PillButton
            row
            label="Save to favorites"
            disabled={!canRun}
            onPress={async () => {
              await addFavorite({ type: 'action', actionId: command.id, data: values })
              onSaved && onSaved()
              onClose()
            }}
          />
          <RunButton label="Run" onRun={handleRun} disabled={isSending} />
        </View>
      </SafeAreaView>
      {copied && (
        <View style={{ position: 'absolute', top: 80, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ backgroundColor: tokens.color.surface2, borderRadius: tokens.radius.pill, paddingVertical: 8, paddingHorizontal: 16 }}>
            <Text style={{ color: tokens.color.ink, fontWeight: 'bold' }}>Copied to clipboard</Text>
          </View>
        </View>
      )}
    </Modal>
  )
}

export default APICommandModal
