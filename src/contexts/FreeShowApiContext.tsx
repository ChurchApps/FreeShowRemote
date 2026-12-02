import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { configService } from '../config/AppConfig'
import { ErrorLogger } from '../services/ErrorLogger'
import { useConnection } from './ConnectionStateContext'

/**
 * offline      not connected to a computer
 * unavailable  connected, but the API port is switched off in FreeShow
 * connecting   opening the API socket (also while it retries after a drop)
 * connected    ready to send
 * failed       could not reach the API
 */
export type ApiStatus = 'offline' | 'unavailable' | 'connecting' | 'connected' | 'failed'

interface FreeShowApi {
  status: ApiStatus
  connected: boolean
  /** The most recent reply from FreeShow, for commands that read information back. */
  lastResponse: unknown
  /** Resolves true when the command was handed to the socket. */
  send: (action: string, data?: Record<string, unknown>) => Promise<boolean>
  retry: () => void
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
  const [socketStatus, setSocketStatus] = useState<'connecting' | 'connected' | 'failed'>('connecting')
  const [lastResponse, setLastResponse] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  const socketRef = useRef<Socket | null>(null)

  const wanted = users > 0
  const reachable = isConnected && !!connectionHost && apiPort > 0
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
    })
    let failTimer: ReturnType<typeof setTimeout> | null = null

    socket.on('connect', () => {
      if (failTimer) clearTimeout(failTimer)
      failTimer = null
      setSocketStatus('connected')
    })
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
  }, [wanted, reachable, connectionHost, apiPort, attempt])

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
  const acquire = useCallback(() => {
    setUsers(value => value + 1)
    return () => setUsers(value => value - 1)
  }, [])

  const value = useMemo<FreeShowApi>(
    () => ({ status, connected: status === 'connected', lastResponse, send, retry, acquire }),
    [status, lastResponse, send, retry, acquire]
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
