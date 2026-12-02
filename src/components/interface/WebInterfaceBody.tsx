import { WifiSlash } from 'phosphor-react-native'
import React, { useEffect, useRef, useState } from 'react'
import { Animated, Image, StyleSheet, Text, View } from 'react-native'
import { WebView } from 'react-native-webview'
import { useConnection } from '../../contexts'
import { tokens } from '../../theme/tokens'
import StateView from '../StateView'
import { motion } from '../../theme/motion';

type LoadStatus = 'loading' | 'ready' | 'error'

// A page that has not reached 50% after this long is treated as unreachable.
const LOAD_TIMEOUT_MS = 20000

const stripSlash = (u?: string) => (u || '').replace(/\/+$/, '')

interface WebInterfaceBodyProps {
  url: string
  title: string
  /** Bumped by the frame's reload button; every bump starts a fresh load of the page in front. */
  attempt: number
  onRetry: () => void
  onClose: () => void
}

/**
 * A FreeShow web interface: the page, its loading cover and its error state. Pages stay mounted once
 * opened so switching back is instant, and the other interfaces are warmed up in the background.
 */
const WebInterfaceBody: React.FC<WebInterfaceBodyProps> = ({ url, title, attempt, onRetry, onClose }) => {
  const { state } = useConnection()
  const { connectionHost, currentShowPorts } = state
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [visited, setVisited] = useState<string[]>([url])
  const loadedRef = useRef(new Set<string>())
  const progressRef = useRef(0)

  // Every new page or retry starts a fresh load, and a watchdog guarantees the cover goes away.
  useEffect(() => {
    setVisited(v => (v.includes(url) ? v : [...v, url]))
    if (loadedRef.current.has(url)) {
      setStatus('ready')
      return
    }
    progressRef.current = 0
    setStatus('loading')
    setErrorMessage('')
    const timer = setTimeout(() => {
      setStatus(prev => {
        if (prev !== 'loading') return prev
        if (progressRef.current >= 0.5) return 'ready'
        setErrorMessage('FreeShow is taking too long to answer. It may be busy or on another network.')
        return 'error'
      })
    }, LOAD_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [url, attempt])

  // Loading cover: shown immediately, fades out quickly when the page is ready.
  const cover = useRef(new Animated.Value(1)).current
  const [coverMounted, setCoverMounted] = useState(true)
  useEffect(() => {
    if (status === 'loading') {
      cover.setValue(1)
      setCoverMounted(true)
      return
    }
    Animated.timing(cover, { toValue: 0, duration: motion.duration.fast, easing: motion.ease.out, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setCoverMounted(false)
    })
  }, [status, cover])

  // Once the page in front is ready, warm up the other interfaces one at a time so the switcher is instant.
  useEffect(() => {
    if (status !== 'ready' || !connectionHost || !currentShowPorts) return
    const others = (['remote', 'stage', 'control', 'output'] as const)
      .map(id => currentShowPorts[id])
      .filter(port => port > 0)
      .map(port => `http://${connectionHost}:${port}`)
    const timers = others.map((pageUrl, i) => setTimeout(() => setVisited(v => (v.includes(pageUrl) ? v : [...v, pageUrl])), 800 + i * 1500))
    return () => timers.forEach(clearTimeout)
  }, [status, connectionHost, currentShowPorts])

  const fail = (message: string) => {
    setErrorMessage(message)
    setStatus('error')
  }

  const handleReady = (pageUrl: string) => {
    loadedRef.current.add(pageUrl)
    if (pageUrl === url) setStatus(prev => (prev === 'error' ? prev : 'ready'))
  }

  return (
    <View style={styles.fill}>
      {visited.map(pageUrl => (
        // The WebView sits in its own absolute-fill holder: sizing the WebView itself with absolute offsets
        // makes it come out at half the height on Android.
        <View key={`${pageUrl}-${pageUrl === url ? attempt : 0}`} style={[styles.holder, pageUrl !== url && styles.webViewHidden]}>
        <WebView
          source={{ uri: pageUrl }}
          style={styles.webView}
          onLoadProgress={e => {
            if (pageUrl === url) progressRef.current = e.nativeEvent.progress
            if (e.nativeEvent.progress >= 0.9) handleReady(pageUrl)
          }}
          onLoadEnd={() => handleReady(pageUrl)}
          onError={e => {
            const d = (e.nativeEvent.description || '').toLowerCase()
            if (pageUrl === url)
              fail(
                /timed out|timeout/.test(d)
                  ? 'FreeShow is taking too long to answer. It may be busy or on another network.'
                  : "Make sure FreeShow is open on your computer and you're on the same Wi-Fi."
              )
          }}
          onHttpError={e => {
            if (pageUrl === url && stripSlash(e.nativeEvent.url) === stripSlash(url)) {
              fail(
                e.nativeEvent.statusCode === 404
                  ? 'This page is not available. Check that the interface is turned on in FreeShow.'
                  : 'FreeShow ran into a problem loading this page. Try again in a moment.'
              )
            }
          }}
          startInLoadingState={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="always"
          allowsFullscreenVideo={true}
        />
        </View>
      ))}

      {coverMounted && status !== 'error' && (
        <Animated.View style={[styles.cover, { opacity: cover }]} pointerEvents="none">
          <Image source={require('../../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.coverText}>Loading {title}</Text>
        </Animated.View>
      )}

      {status === 'error' && (
        <View style={styles.cover}>
          <StateView
            icon={WifiSlash}
            title={`Can't reach ${title}`}
            body={errorMessage || "Make sure FreeShow is open on your computer and you're on the same Wi-Fi."}
            actionLabel="Try again"
            onAction={onRetry}
            secondaryLabel="Back"
            onSecondary={onClose}
          />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: tokens.color.ground },
  holder: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  webView: { flex: 1, backgroundColor: tokens.color.ground },
  webViewHidden: { opacity: 0, zIndex: -1 },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: tokens.color.ground, zIndex: 1 },
  logo: { width: 72, height: 72, marginBottom: 16 },
  coverText: { fontSize: 16, color: tokens.color.inkDim, textAlign: 'center', maxWidth: 360 },
})

export default WebInterfaceBody
