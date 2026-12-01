import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { Check } from 'phosphor-react-native'
import { tokens } from '../../theme/tokens'
import { getDeviceType } from '../../utils/navigationUtils'
import PressScale from '../PressScale'
import TVFocusable from '../TVFocusable'

type Phase = 'idle' | 'busy' | 'done'

/** Accent pill that shows progress while the command runs, then a brief Check. `run` resolves to true on success. */
const RunButton: React.FC<{ label: string; onRun: () => Promise<boolean> | boolean; disabled?: boolean }> = ({ label, onRun, disabled = false }) => {
  const [phase, setPhase] = useState<Phase>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const press = async () => {
    if (phase !== 'idle') return
    setPhase('busy')
    const ok = await onRun()
    if (ok) {
      setPhase('done')
      timer.current = setTimeout(() => setPhase('idle'), 900)
    } else {
      setPhase('idle')
    }
  }

  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {phase === 'busy' && <ActivityIndicator size="small" color="#ffffff" />}
      {phase === 'done' && <Check size={20} weight="bold" color="#ffffff" />}
      <Text style={styles.text}>{phase === 'busy' ? 'Sending' : phase === 'done' ? 'Sent' : label}</Text>
    </View>
  )
  const style = [styles.button, disabled && { opacity: 0.5 }]

  if (getDeviceType().isTV) {
    return (
      <TVFocusable onPress={press} disabled={disabled} focusRadius={tokens.radius.pill} containerStyle={{ flex: 1 }} style={StyleSheet.flatten(style)}>
        {content}
      </TVFocusable>
    )
  }
  return (
    <PressScale onPress={press} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={style}>
      {content}
    </PressScale>
  )
}

const styles = StyleSheet.create({
  button: { flex: 1, minHeight: 48, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  text: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
})

export default RunButton
