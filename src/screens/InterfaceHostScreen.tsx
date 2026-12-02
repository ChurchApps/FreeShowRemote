import * as Clipboard from 'expo-clipboard'
import * as ScreenOrientation from 'expo-screen-orientation'
import { ArrowClockwise, ArrowSquareOut, DeviceMobile } from 'phosphor-react-native'
import React, { useEffect, useState } from 'react'
import { Linking } from 'react-native'
import ApiConsole from '../components/api/ApiConsole'
import ErrorModal from '../components/ErrorModal'
import InterfaceFrame, { FrameButton } from '../components/interface/InterfaceFrame'
import WebInterfaceBody from '../components/interface/WebInterfaceBody'
import { useConnection } from '../contexts'
import { ErrorLogger } from '../services/ErrorLogger'
import { tokens } from '../theme/tokens'
import { ShowOption } from '../types'
import { getDeviceType } from '../utils/navigationUtils'

interface InterfaceHostScreenProps {
  navigation: any
  route: any
}

const isLandscapeOrientation = (orientation: ScreenOrientation.Orientation) =>
  orientation === ScreenOrientation.Orientation.LANDSCAPE_LEFT || orientation === ScreenOrientation.Orientation.LANDSCAPE_RIGHT

/**
 * Hosts one full-screen interface at a time inside the shared frame: a FreeShow web page, or the API
 * console. Switching interfaces only changes the route params, so the frame never remounts.
 */
const InterfaceHostScreen: React.FC<InterfaceHostScreenProps> = ({ navigation, route }) => {
  const { url, title = 'FreeShow', showId, initialFullscreen = false } = route.params || {}
  const { state } = useConnection()
  const { connectionHost } = state
  const isTV = getDeviceType().isTV
  const isApi = showId === 'api'

  const [attempt, setAttempt] = useState(0)
  const [orientation, setOrientation] = useState<ScreenOrientation.Orientation>(ScreenOrientation.Orientation.PORTRAIT_UP)
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    ScreenOrientation.getOrientationAsync().then(setOrientation)
    const subscription = ScreenOrientation.addOrientationChangeListener(event => setOrientation(event.orientationInfo.orientation))
    return () => subscription?.remove()
  }, [])

  const handleClose = () => {
    ScreenOrientation.unlockAsync().catch(() => undefined)
    if (navigation.canGoBack()) navigation.goBack()
    else navigation.navigate('Main')
  }

  const handleSelectShow = (show: ShowOption) => {
    if (show.id === 'api') {
      navigation.setParams({ url: undefined, title: 'API', showId: 'api' })
      return
    }
    if (!connectionHost) {
      setNotice({ title: 'Error', message: 'No connection host available' })
      return
    }
    navigation.setParams({ url: `http://${connectionHost}:${show.port}`, title: show.title, showId: show.id })
  }

  const handleRotate = async () => {
    try {
      await ScreenOrientation.lockAsync(
        isLandscapeOrientation(orientation) ? ScreenOrientation.OrientationLock.PORTRAIT_UP : ScreenOrientation.OrientationLock.LANDSCAPE_LEFT
      )
    } catch (error) {
      ErrorLogger.error('Failed to rotate screen', 'InterfaceHostScreen', error instanceof Error ? error : new Error(String(error)))
      setNotice({ title: 'Error', message: 'Failed to rotate screen' })
    }
  }

  const handleOpenInBrowser = async () => {
    if (!url) return setNotice({ title: 'Error', message: 'No URL available to open' })
    try {
      if (!(await Linking.canOpenURL(url))) throw new Error('URL not supported')
      await Linking.openURL(url)
    } catch (error) {
      ErrorLogger.error('Failed to open URL in browser', 'InterfaceHostScreen', error instanceof Error ? error : new Error(String(error)))
      setNotice({ title: 'Error', message: 'Failed to open in browser' })
    }
  }

  const handleCopyUrl = async () => {
    if (!url) return setNotice({ title: 'Error', message: 'No URL available to copy' })
    try {
      await Clipboard.setStringAsync(url)
      setNotice({ title: 'Copied', message: 'URL copied to clipboard' })
    } catch (error) {
      ErrorLogger.error('Failed to copy URL', 'InterfaceHostScreen', error instanceof Error ? error : new Error(String(error)))
      setNotice({ title: 'Error', message: 'Failed to copy URL to clipboard' })
    }
  }

  // Header buttons that only make sense for the current interface.
  const actions = isApi ? null : (
    <>
      <FrameButton onPress={() => setAttempt(a => a + 1)} label="Reload">
        <ArrowClockwise size={20} weight="bold" color={tokens.color.ink} />
      </FrameButton>
      {!isTV && (
        <FrameButton onPress={handleOpenInBrowser} onLongPress={handleCopyUrl} label="Open in browser">
          <ArrowSquareOut size={20} weight="bold" color={tokens.color.ink} />
        </FrameButton>
      )}
      {showId === 'output' && (
        <FrameButton onPress={handleRotate} label="Rotate screen">
          <DeviceMobile size={20} weight="bold" color={tokens.color.ink} style={isLandscapeOrientation(orientation) ? undefined : { transform: [{ rotate: '90deg' }] }} />
        </FrameButton>
      )}
    </>
  )

  return (
    <>
      <InterfaceFrame title={title} showId={showId} onClose={handleClose} onSelectShow={handleSelectShow} actions={actions} initialFullscreen={initialFullscreen}>
        {isApi ? (
          <ApiConsole navigation={navigation} onExit={handleClose} />
        ) : url ? (
          <WebInterfaceBody url={url} title={title} attempt={attempt} onRetry={() => setAttempt(a => a + 1)} onClose={handleClose} />
        ) : null}
      </InterfaceFrame>

      <ErrorModal visible={!!notice} title={notice?.title ?? ''} message={notice?.message ?? ''} onClose={() => setNotice(null)} />
    </>
  )
}

export default InterfaceHostScreen
