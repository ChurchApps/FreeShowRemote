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
  /** Internal: keeps the socket open while a screen needs it. Returns the release function. */
  acquire: () => () => void
}

const FreeShowApiContext = createContext<FreeShowApi | null>(null)

/** How long a failing socket is allowed to keep retrying before the UI calls it unreachable. */
const FAIL_AFTER_MS = 3000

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

  const wanted = users > 0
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

    socket.on('connect', () => {
      if (failTimer) clearTimeout(failTimer)
      failTimer = null
      setSocketStatus('connected')
      if (rememberRef.current && password && connectionHost) {
        rememberRef.current = false
        apiPasswordStore.set(connectionHost, password).then(() => setHasSavedPassword(true))
      }
    })
    socket.on('disconnect', reason => {
      ErrorLogger.info('FreeShow API disconnected', 'FreeShowApi', { reason })
      setSocketStatus('connecting')
    })
    socket.on('connect_error', error => {
      // A server that wants a password refuses the handshake with a message about it. Stop retrying and ask.
      if (/unauthori[sz]ed|password|auth|forbidden|denied/i.test(error.message || '')) {
        if (failTimer) clearTimeout(failTimer)
        failTimer = null
        socket.disconnect()
        setPasswordRejected(!!password)
        setSocketStatus('locked')
        return
      }
      ErrorLogger.error('FreeShow API connection error', 'FreeShowApi', error)
      if (!failTimer) {
        failTimer = setTimeout(() => {
          if (!socket.connected) setSocketStatus('failed')
        }, FAIL_AFTER_MS)
      }
    })
    socket.on('data', (reply: unknown) => {
      try {
        setLastResponse(typeof reply === 'string' ? JSON.parse(reply) : reply)
      } catch {
        setLastResponse(reply)
      }
    })

    socketRef.current = socket
    return () => {
      if (failTimer) clearTimeout(failTimer)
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
    () => ({ status, connected: status === 'connected', lastResponse, send, retry, passwordRejected, unlock, hasSavedPassword, forgetPassword, acquire }),
    [status, lastResponse, send, retry, passwordRejected, unlock, hasSavedPassword, forgetPassword, acquire]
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
export function useFreeShowApiSettings(): Pick<FreeShowApi, 'hasSavedPassword' | 'forgetPassword'> {
  const api = useContext(FreeShowApiContext)
  if (!api) throw new Error('useFreeShowApiSettings must be used within a FreeShowApiProvider')
  return api
}
