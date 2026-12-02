import { Code, Gear, Star, WifiSlash } from 'phosphor-react-native'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import ConfirmRunModal from './ConfirmRunModal'
import APICommandModal from './APICommandModal'
import CommandCard from './CommandCard'
import CustomCommandModal from './CustomCommandModal'
import { CategoryCard, FavoriteTile, SearchField, SectionLabel } from './ApiTiles'
import { categoryIcon } from './categoryIcons'
import ApiPasswordGate from './ApiPasswordGate'
import ErrorModal from '../ErrorModal'
import StateView from '../StateView'
import { useApiFavorites } from '../../hooks/useApiFavorites'
import { useConnection } from '../../contexts'
import { useFreeShowApi } from '../../hooks/useFreeShowApi'
import { categoryName, describeCommand, hasInput, isLookup, needsConfirmation } from '../../services/api/apiPresentation'
import { ApiCommandDef, apiCategories, findCommandById } from '../../services/api/apiSchema'
import { buildSendArgsFromFavorite } from '../../services/api/favoriteUtils'
import { tokens } from '../../theme/tokens'
import { getDeviceType } from '../../utils/navigationUtils'

const chunk = <T,>(items: T[], size: number): T[][] => {
  const rows: T[][] = []
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size))
  return rows
}

interface ApiConsoleProps {
  navigation: any
  /** Leaves the interface; used by the error states' Back button. */
  onExit: () => void
}

/**
 * The API controls: search, pinned favorites and the command categories. It is content only; the
 * interface frame around it owns the header and fullscreen. The API connection comes from the shared
 * `useFreeShowApi()` hook, so this screen never opens a socket of its own.
 */
const ApiConsole: React.FC<ApiConsoleProps> = ({ navigation, onExit }) => {
  const isTV = getDeviceType().isTV
  const { status, connected, send, retry, passwordRejected, unlock } = useFreeShowApi()
  const { connectionName, connectionHost } = useConnection().state
  const { favorites, removeFavorite, toggleActionId } = useApiFavorites()

  const [query, setQuery] = useState('')
  const [showCustom, setShowCustom] = useState(false)
  const [activeCommandId, setActiveCommandId] = useState<string | null>(null)
  const [confirmCommandId, setConfirmCommandId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [doneKey, setDoneKey] = useState<string | null>(null)
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (doneTimer.current) clearTimeout(doneTimer.current) }, [])

  const flashDone = (key: string) => {
    setDoneKey(key)
    if (doneTimer.current) clearTimeout(doneTimer.current)
    doneTimer.current = setTimeout(() => setDoneKey(null), 900)
  }

  /** Sends a command and shows a check on `key` if it went out; says so if the API isn't ready. */
  const run = async (action: string, data: Record<string, unknown>, key: string) => {
    if (await send(action, data)) flashDone(key)
    else setNotice(status === 'connecting' ? "Still connecting to FreeShow's API. Try again in a moment." : 'Not connected to the FreeShow API.')
  }

  const searching = query.trim().length > 0
  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return []
    return apiCategories
      .flatMap(cat =>
        cat.commands.map(cmd => {
          const { label, qualifier } = describeCommand(cmd)
          return { cmd, haystack: `${label} ${qualifier ?? ''} ${categoryName(cat)} ${cmd.id}`.toLowerCase() }
        })
      )
      .filter(({ haystack }) => words.every(word => haystack.includes(word)))
      .slice(0, 40)
      .map(({ cmd }) => cmd)
  }, [query])

  const isFavoriteAction = (cmd: ApiCommandDef) => !hasInput(cmd) && !!favorites.find(f => f.type === 'action' && f.actionId === cmd.id)

  /** Tap behaviour: input or lookups open the sheet, removals ask first, everything else just runs. */
  const runCommand = (cmd: ApiCommandDef) => {
    if (hasInput(cmd) || isLookup(cmd.id)) setActiveCommandId(cmd.id)
    else if (needsConfirmation(cmd.id)) setConfirmCommandId(cmd.id)
    else run(cmd.id, {}, cmd.id)
  }

  const runFavorite = (fav: (typeof favorites)[number]) => {
    if (fav.type === 'action' && (!fav.data || Object.keys(fav.data).length === 0) && isLookup(fav.actionId)) {
      setActiveCommandId(fav.actionId)
      return
    }
    const args = buildSendArgsFromFavorite(fav)
    if (args) run(args.action, args.data || {}, fav.id)
  }

  const centered = (node: React.ReactNode) => <View style={styles.centered}>{node}</View>

  if (status === 'offline') {
    return centered(<StateView icon={WifiSlash} title="Not connected to FreeShow" body="Connect to your computer to use the API." actionLabel="Back" onAction={onExit} />)
  }
  if (status === 'unavailable') {
    return centered(<StateView icon={Gear} title="The API is switched off" body="Turn on the API in FreeShow, then reconnect." actionLabel="Back" onAction={onExit} />)
  }
  if (status === 'locked') {
    // Fresh key per attempt so a refused password clears the field.
    return <ApiPasswordGate key={passwordRejected ? 'again' : 'first'} rejected={passwordRejected} computerName={connectionName || connectionHost} onSubmit={unlock} onBack={onExit} />
  }
  if (status === 'failed') {
    return centered(
      <StateView
        icon={WifiSlash}
        title="Can't reach the API"
        body="Make sure FreeShow is open, its API is on, and you're on the same Wi-Fi."
        actionLabel="Try again"
        onAction={retry}
        secondaryLabel="Back"
        onSecondary={onExit}
      />
    )
  }

  const activeCommand = activeCommandId ? findCommandById(activeCommandId)?.command : undefined
  const confirmCommand = confirmCommandId ? findCommandById(confirmCommandId)?.command : undefined

  return (
    <View style={styles.fill}>
      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={{ marginBottom: 22 }}>
          <SearchField value={query} onChange={setQuery} placeholder="Search commands" />
        </View>

        {searching ? (
          <View style={{ marginBottom: 22 }}>
            <SectionLabel>{results.length === 1 ? '1 result' : `${results.length} results`}</SectionLabel>
            {results.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.dim}>Nothing matches “{query.trim()}”. Try a shorter word, like “slide” or “timer”.</Text>
              </View>
            ) : (
              <View style={isTV ? { gap: 10 } : styles.groupCard}>
                {results.map((cmd, index) => (
                  <React.Fragment key={cmd.id}>
                    {!isTV && index > 0 && <View style={styles.divider} />}
                    <CommandCard
                      command={cmd}
                      done={doneKey === cmd.id}
                      isFavorite={isFavoriteAction(cmd)}
                      onToggleFavorite={() => (hasInput(cmd) ? setActiveCommandId(cmd.id) : toggleActionId(cmd.id))}
                      onPress={() => runCommand(cmd)}
                    />
                  </React.Fragment>
                ))}
              </View>
            )}
          </View>
        ) : (
          <>
            <View style={{ marginBottom: 26 }}>
              <SectionLabel>Favorites</SectionLabel>
              {favorites.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Star size={22} color={tokens.color.accent} weight="fill" />
                  <Text style={[styles.dim, { marginLeft: 12 }]}>Pin the commands you use most. Tap the star beside any command and it lands here, one tap away.</Text>
                </View>
              ) : (
                chunk(favorites, 2).map((pair, rowIndex) => (
                  <View key={rowIndex} style={styles.tileRow}>
                    {pair.map((fav, idx) => {
                      const isAction = fav.type === 'action'
                      const found = isAction ? findCommandById(fav.actionId)?.command : undefined
                      const described = found ? describeCommand(found) : undefined
                      return (
                        <FavoriteTile
                          key={`${fav.id}-${idx}`}
                          label={described?.label ?? (isAction ? fav.actionId : 'Custom command')}
                          hint={described?.qualifier}
                          done={doneKey === fav.id}
                          onPress={() => runFavorite(fav)}
                          onLongPress={() => removeFavorite(fav.id)}
                        />
                      )
                    })}
                    {pair.length === 1 && <View style={{ flex: 1 }} />}
                  </View>
                ))
              )}
              {favorites.length > 0 && <Text style={styles.hint}>Touch and hold a favorite to remove it.</Text>}
            </View>

            <SectionLabel>Browse</SectionLabel>
            {chunk<React.ReactNode>(
              [
                ...apiCategories.map(cat => (
                  <CategoryCard key={cat.id} name={categoryName(cat)} count={cat.commands.length} icon={categoryIcon(cat.id)} onPress={() => navigation.navigate('APICategory', { categoryId: cat.id })} />
                )),
                <CategoryCard key="custom" name="Custom command" icon={<Code size={20} color={tokens.color.ink} weight="bold" />} disabled={!connected} onPress={() => setShowCustom(true)} />,
              ],
              2
            ).map((pair, rowIndex) => (
              <View key={rowIndex} style={styles.tileRow}>
                {pair}
                {pair.length === 1 && <View style={{ flex: 1 }} />}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {status === 'connecting' && (
        <View style={styles.connecting} pointerEvents="none">
          <ActivityIndicator size="small" color={tokens.color.accent} />
          <Text style={styles.connectingText}>Connecting to the API…</Text>
        </View>
      )}

      {activeCommand && <APICommandModal visible onClose={() => setActiveCommandId(null)} command={activeCommand} onSaved={() => setActiveCommandId(null)} />}
      <CustomCommandModal visible={showCustom} onClose={() => setShowCustom(false)} onSaved={() => setShowCustom(false)} />
      <ConfirmRunModal
        visible={!!confirmCommand}
        title={confirmCommand ? describeCommand(confirmCommand).label : 'Run command'}
        message="Are you sure you want to run this command?"
        onCancel={() => setConfirmCommandId(null)}
        onConfirm={async () => {
          if (confirmCommand) {
            await run(confirmCommand.id, {}, confirmCommand.id)
            setConfirmCommandId(null)
          }
        }}
      />
      <ErrorModal visible={!!notice} title="Can't run that" message={notice ?? ''} onClose={() => setNotice(null)} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  tileRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  groupCard: { borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: tokens.color.line, marginHorizontal: 16 },
  emptyCard: { flexDirection: 'row', alignItems: 'center', borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, padding: 16 },
  dim: { flex: 1, fontSize: 14, lineHeight: 20, color: tokens.color.inkDim },
  hint: { fontSize: 12, color: tokens.color.inkFaint, marginHorizontal: 4, marginTop: 2 },
  connecting: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  connectingText: { color: tokens.color.inkDim, fontSize: 13 },
})

export default ApiConsole
