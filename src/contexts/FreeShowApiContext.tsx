import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { configService } from '../config/AppConfig'
import { apiPasswordStore } from '../services/ApiPasswordStore'
import { ErrorLogger } from '../services/ErrorLogger'
import { useConnection } from './ConnectionStateContext'

/**
 * offline      not connected to a computer
 * unavailable  connected, but the API port is switched off in FreeShow
 * connecting   opening the API socket (also while it retries after a drop)
 * connected    ready to send
 * failed       could not reach the API
 * locked       the API needs a password (none given, or the one given was refused)
 */
export type ApiStatus = 'offline' | 'unavailable' | 'connecting' | 'connected' | 'failed' | 'locked'

interface FreeShowApi {
  status: ApiStatus
  connected: boolean
  /** The most recent reply from FreeShow, for commands that read information back. */
  lastResponse: unknown
  /** Resolves true when the command was handed to the socket. */
  send: (action: string, data?: Record<string, unknown>) => Promise<boolean>
  retry: () => void
  /** While locked: true when a password was already tried and refused. */
  passwordRejected: boolean
  /** Try a password. `remember` keeps it in secure storage for this computer. */
  unlock: (password: string, remember: boolean) => void
  /** Whether a password is saved for the current computer. */
  hasSavedPassword: boolean
  forgetPassword: () => void
  /** Store a password for this computer (from the interface sheet) and reconnect with it. */
  savePassword: (password: string) => void
  /** Internal: keeps the socket open while a screen needs it. Returns the release function. */
  acquire: () => () => void
}

const FreeShowApiContext = createContext<FreeShowApi | null>(null)

/** How long a failing socket is allowed to keep retrying before the UI calls it unreachable. */
const FAIL_AFTER_MS = 3000

/** How long to wait for an "Unauthorized" reply to the first message before treating the API as open. */
const PROBE_MS = 400

/** Longest the UI may show "connecting" before calling the API unreachable. */
const OVERALL_MS = 8000

/**
 * The one API socket for the whole app. Screens never open their own: they call `useFreeShowApi()`,
 * which keeps this socket open for as long as at least one of them is on screen.
 */
export const FreeShowApiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state } = useConnection()
  const { connectionHost, isConnected, currentShowPorts } = state
  const apiPort = currentShowPorts?.api ?? 0

  const [users, setUsers] = useState(0)
  const [socketStatus, setSocketStatus] = useState<'connecting' | 'connected' | 'failed' | 'locked'>('connecting')
  const [password, setPassword] = useState<string | null>(null)
  const [passwordLoaded, setPasswordLoaded] = useState(false)
  const [passwordRejected, setPasswordRejected] = useState(false)
  const [hasSavedPassword, setHasSavedPassword] = useState(false)
  const [lastResponse, setLastResponse] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  const socketRef = useRef<Socket | null>(null)
  /** A typed password is only saved once the server has accepted it. */
  const rememberRef = useRef(false)

  // The socket stays open whenever the API is on, so opening API Controls is instant instead of waiting on a handshake.
  const wanted = users > 0 || (isConnected && apiPort > 0)
  const reachable = isConnected && !!connectionHost && apiPort > 0 && passwordLoaded

  // Load this computer's saved password before the first socket opens.
  useEffect(() => {
    let cancelled = false
    setPasswordLoaded(false)
    setPasswordRejected(false)
    if (!connectionHost) {
      setPassword(null)
      setHasSavedPassword(false)
      return
    }
    apiPasswordStore.get(connectionHost).then(saved => {
      if (cancelled) return
      setPassword(saved)
      setHasSavedPassword(!!saved)
      setPasswordLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [connectionHost])
  const status: ApiStatus = !isConnected || !connectionHost ? 'offline' : apiPort <= 0 ? 'unavailable' : socketStatus

  useEffect(() => {
    if (!wanted || !reachable) return
    setSocketStatus('connecting')
    const socket = io(`http://${connectionHost}:${apiPort}`, {
      transports: ['websocket'],
      timeout: configService.getNetworkConfig().connectionTimeout,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
      auth: password ? { password } : {},
    })
    let failTimer: ReturnType<typeof setTimeout> | null = null

    let probeTimer: ReturnType<typeof setTimeout> | null = null
    const lock = () => {
      if (probeTimer) clearTimeout(probeTimer)
      probeTimer = null
      if (failTimer) clearTimeout(failTimer)
      failTimer = null
      setPasswordRejected(!!password)
      setSocketStatus('locked')
    }

    // FreeShow accepts the connection either way and checks the password on every message, so send a harmless
    // one first. A 401 reply means a password is needed; silence for a moment means we're in.
    socket.on('connect', () => {
      if (failTimer) clearTimeout(failTimer)
      failTimer = null
      socket.emit('data', JSON.stringify({ action: '__auth_check' }))
      probeTimer = setTimeout(() => {
        probeTimer = null
        setSocketStatus('connected')
        if (rememberRef.current && password && connectionHost) {
          rememberRef.current = false
          apiPasswordStore.set(connectionHost, password).then(() => setHasSavedPassword(true))
        }
      }, PROBE_MS)
    })
    socket.on('error', (message: unknown) => {
      if (/unauthori[sz]ed|\b401\b/i.test(String(message))) lock()
    })
    // Never sit on "connecting" forever: if nothing has answered by now, say so and offer a retry.
    const overallTimer = setTimeout(() => setSocketStatus(current => (current === 'connecting' ? 'failed' : current)), OVERALL_MS)
    socket.on('disconnect', reason => {
      ErrorLogger.info('FreeShow API disconnected', 'FreeShowApi', { reason })
      setSocketStatus('connecting')
    })
    socket.on('connect_error', error => {
      ErrorLogger.error('FreeShow API connection error', 'FreeShowApi', error)
      if (!failTimer) {
        failTimer = setTimeout(() => {
          if (!socket.connected) setSocketStatus('failed')
        }, FAIL_AFTER_MS)
      }
    })
    socket.on('data', (reply: unknown) => {
      let parsed: unknown = reply
      try {
        parsed = typeof reply === 'string' ? JSON.parse(reply) : reply
      } catch {
        // Not JSON: keep the raw reply.
      }
      if ((parsed as { status?: number } | null)?.status === 401) {
        lock()
        return
      }
      setLastResponse(parsed)
    })

    socketRef.current = socket
    return () => {
      if (failTimer) clearTimeout(failTimer)
      if (probeTimer) clearTimeout(probeTimer)
      clearTimeout(overallTimer)
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [wanted, reachable, connectionHost, apiPort, attempt, password])

  const send = useCallback(async (action: string, data: Record<string, unknown> = {}) => {
    const socket = socketRef.current
    if (!socket || !socket.connected) return false
    try {
      ErrorLogger.debug('Sending API command', 'FreeShowApi', { action })
      socket.emit('data', JSON.stringify({ action, ...data }))
      return true
    } catch (error) {
      ErrorLogger.error('API send failed', 'FreeShowApi', error instanceof Error ? error : new Error(String(error)))
      return false
    }
  }, [])

  const retry = useCallback(() => setAttempt(value => value + 1), [])

  const unlock = useCallback(
    (next: string, remember: boolean) => {
      if (!connectionHost) return
      setPasswordRejected(false)
      setPassword(next)
      setAttempt(value => value + 1)
      rememberRef.current = remember
    },
    [connectionHost]
  )

  const savePassword = useCallback(
    (next: string) => {
      if (!connectionHost) return
      const value = next.trim()
      if (!value) return
      apiPasswordStore.set(connectionHost, value)
      setHasSavedPassword(true)
      setPasswordRejected(false)
      setPassword(value)
      setAttempt(count => count + 1)
    },
    [connectionHost]
  )

  const forgetPassword = useCallback(() => {
    if (!connectionHost) return
    apiPasswordStore.clear(connectionHost)
    setHasSavedPassword(false)
    setPassword(null)
    setAttempt(value => value + 1)
  }, [connectionHost])
  const acquire = useCallback(() => {
    setUsers(value => value + 1)
    return () => setUsers(value => value - 1)
  }, [])

  const value = useMemo<FreeShowApi>(
    () => ({ status, connected: status === 'connected', lastResponse, send, retry, passwordRejected, unlock, hasSavedPassword, forgetPassword, savePassword, acquire }),
    [status, lastResponse, send, retry, passwordRejected, unlock, hasSavedPassword, forgetPassword, savePassword, acquire]
  )

  return <FreeShowApiContext.Provider value={value}>{children}</FreeShowApiContext.Provider>
}

/** The shared API connection. Using it keeps the socket open while the calling screen is mounted. */
export function useFreeShowApi(): Omit<FreeShowApi, 'acquire'> {
  const api = useContext(FreeShowApiContext)
  if (!api) throw new Error('useFreeShowApi must be used within a FreeShowApiProvider')
  const { acquire } = api
  useEffect(() => acquire(), [acquire])
  return api
}

/** Reads the API state without opening the socket; for screens that only need to show or change settings. */
export function useFreeShowApiSettings(): Pick<FreeShowApi, 'hasSavedPassword' | 'forgetPassword' | 'savePassword'> {
  const api = useContext(FreeShowApiContext)
  if (!api) throw new Error('useFreeShowApiSettings must be used within a FreeShowApiProvider')
  return api
}
