import { ArrowsOut, Info, X } from 'phosphor-react-native'
import React, { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, TouchableWithoutFeedback, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { configService } from '../../config/AppConfig'
import { useConnection } from '../../contexts'
import { tokens } from '../../theme/tokens'
import { ShowOption } from '../../types'
import { getDeviceType } from '../../utils/navigationUtils'
import PressScale from '../PressScale'
import ShowSwitcher from '../ShowSwitcher'
import TVFocusable from '../TVFocusable'

/** Round header button. Screens pass these as `actions` so every interface has the same controls. */
export const FrameButton: React.FC<{ onPress: () => void; onLongPress?: () => void; label: string; children: React.ReactNode }> = ({
  onPress,
  onLongPress,
  label,
  children,
}) =>
  getDeviceType().isTV ? (
    <TVFocusable onPress={onPress} onLongPress={onLongPress} focusRadius={tokens.radius.pill}>
      <Pressable style={styles.iconButton} onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={label}>
        {children}
      </Pressable>
    </TVFocusable>
  ) : (
    <PressScale style={styles.iconButton} onPress={onPress} onLongPress={onLongPress} delayLongPress={300} accessibilityRole="button" accessibilityLabel={label}>
      {children}
    </PressScale>
  )

interface InterfaceFrameProps {
  title: string
  /** Which interface is showing; the switcher highlights it. */
  showId: string
  onClose: () => void
  onSelectShow: (show: ShowOption) => void
  /** Buttons between the switcher and the fullscreen toggle. */
  actions?: React.ReactNode
  initialFullscreen?: boolean
  children: React.ReactNode
}

/**
 * The one piece of chrome every full-screen interface (web pages and the API console) lives in:
 * close, the interface switcher, optional actions and fullscreen. Content is passed in as children
 * and never draws a header of its own.
 */
const InterfaceFrame: React.FC<InterfaceFrameProps> = ({ title, showId, onClose, onSelectShow, actions, initialFullscreen = false, children }) => {
  const { state } = useConnection()
  const { connectionHost, currentShowPorts } = state
  const isTV = getDeviceType().isTV
  const network = configService.getNetworkConfig()

  const [fullscreen, setFullscreen] = useState(initialFullscreen)
  const [hintVisible, setHintVisible] = useState(false)
  const [lastTap, setLastTap] = useState<number | null>(null)
  const [cornerFlash, setCornerFlash] = useState(false)

  useEffect(() => {
    if (!fullscreen) return
    setHintVisible(true)
    const timer = setTimeout(() => setHintVisible(false), network.fullscreenHintDuration)
    return () => clearTimeout(timer)
  }, [fullscreen, network.fullscreenHintDuration])

  // Two quick taps on any corner leave fullscreen.
  const handleCornerTap = () => {
    const now = Date.now()
    setCornerFlash(true)
    setTimeout(() => setCornerFlash(false), network.cornerFeedbackDuration)
    if (lastTap && now - lastTap < network.doubleTapDelay) {
      setFullscreen(false)
      setLastTap(null)
    } else {
      setLastTap(now)
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      {!fullscreen && (
        <View style={styles.header}>
          <FrameButton onPress={onClose} label="Close">
            <X size={20} weight="bold" color={tokens.color.ink} />
          </FrameButton>

          {connectionHost ? (
            <ShowSwitcher currentTitle={title} currentShowId={showId} connectionHost={connectionHost} showPorts={currentShowPorts || undefined} onShowSelect={onSelectShow} />
          ) : (
            <View style={styles.titleSlot}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {title}
              </Text>
            </View>
          )}

          {actions}

          {!isTV && (
            <FrameButton onPress={() => setFullscreen(true)} label="Fullscreen">
              <ArrowsOut size={20} weight="bold" color={tokens.color.ink} />
            </FrameButton>
          )}
        </View>
      )}

      <View style={styles.content}>{children}</View>

      {fullscreen && (
        <>
          {hintVisible && (
            <Pressable style={styles.hint} onPress={() => setHintVisible(false)}>
              <View style={styles.hintBox}>
                <Info size={20} weight="fill" color={tokens.color.ink} />
                <Text style={styles.hintText}>Double-tap any corner to exit fullscreen</Text>
              </View>
            </Pressable>
          )}
          {(['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const).map(corner => (
            <TouchableWithoutFeedback key={corner} onPress={handleCornerTap}>
              <View style={[styles.corner, styles[corner], cornerFlash && styles.cornerActive]} />
            </TouchableWithoutFeedback>
          ))}
        </>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.ground },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: tokens.color.ground },
  iconButton: { width: 36, height: 36, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.surface2, alignItems: 'center', justifyContent: 'center' },
  titleSlot: { flex: 1, minWidth: 0, paddingHorizontal: 8 },
  title: { fontSize: 16, fontWeight: '800', color: tokens.color.ink },
  content: { flex: 1, backgroundColor: tokens.color.ground },
  hint: { position: 'absolute', top: 40, left: 20, right: 20, zIndex: 10000, alignItems: 'center' },
  hintBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: tokens.color.surface2, paddingHorizontal: 16, paddingVertical: 12, borderRadius: tokens.radius.card },
  hintText: { color: tokens.color.ink, fontSize: 14 },
  corner: { position: 'absolute', width: 60, height: 60, backgroundColor: 'transparent', zIndex: 9999 },
  topLeft: { top: 0, left: 0 },
  topRight: { top: 0, right: 0 },
  bottomLeft: { bottom: 0, left: 0 },
  bottomRight: { bottom: 0, right: 0 },
  cornerActive: { backgroundColor: tokens.color.surface2, borderRadius: 8 },
})

export default InterfaceFrame
