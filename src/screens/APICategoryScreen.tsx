import React, { useMemo, useState } from 'react'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, StyleSheet, View } from 'react-native'
import { CaretLeft } from 'phosphor-react-native'
import { tokens } from '../theme/tokens'
import ErrorModal from '../components/ErrorModal'
import PressScale from '../components/PressScale'
import ScreenTitle from '../components/ScreenTitle'
import TVFocusable from '../components/TVFocusable'
import { getWideLayout, isPhoneLayout } from '../utils/navigationUtils'
import { apiCategories, ApiCategoryDef } from '../services/api/apiSchema'
import { categoryName, describeCommand, hasInput, isLookup, needsConfirmation } from '../services/api/apiPresentation'
import { useApiFavorites } from '../hooks/useApiFavorites'
import CommandCard from '../components/api/CommandCard'
import APICommandModal from '../components/api/APICommandModal'
import ConfirmRunModal from '../components/api/ConfirmRunModal'
import { useFreeShowApi } from '../hooks/useFreeShowApi'

interface Props {
  route: { params?: { categoryId?: string, highlightCommandId?: string } }
  navigation: any
}

const APICategoryScreen: React.FC<Props> = ({ route, navigation }) => {
  const { categoryId, highlightCommandId } = route.params || {}
  const topInset = useSafeAreaInsets().top
  const { scale, tv, padH, padTop } = isPhoneLayout() ? { scale: 1, tv: false, padH: 16, padTop: topInset + 12 } : getWideLayout()
  const { favorites, toggleActionId } = useApiFavorites()
  const { send } = useFreeShowApi()
  const [notice, setNotice] = useState<string | null>(null)
  const [activeCommandId, setActiveCommandId] = useState<string | null>(null)
  const [confirmCommandId, setConfirmCommandId] = useState<string | null>(null)
  const [doneId, setDoneId] = useState<string | null>(null)
  const doneTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(() => () => { if (doneTimer.current) clearTimeout(doneTimer.current) }, [])

  /** Sends the command and shows a check on its row; says so when the API isn't ready. */
  const runNow = async (id: string) => {
    if (await send(id)) {
      setDoneId(id)
      if (doneTimer.current) clearTimeout(doneTimer.current)
      doneTimer.current = setTimeout(() => setDoneId(null), 900)
    } else {
      setNotice('Not connected to the FreeShow API.')
    }
  }

  const category: ApiCategoryDef | undefined = useMemo(() => {
    const id = categoryId || apiCategories[0]?.id
    return apiCategories.find(c => c.id === id)
  }, [categoryId])
  const activeCommand = useMemo(() => category?.commands.find(c => c.id === activeCommandId) || null, [category, activeCommandId])

  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [blinkOn, setBlinkOn] = useState(false)
  React.useEffect(() => {
    if (!category || !highlightCommandId) return
    const index = category.commands.findIndex(c => c.id === highlightCommandId)
    if (index < 0) return
    const approxItemHeight = 65
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, index * approxItemHeight - 40), animated: true })
    }, 50)
  }, [category, highlightCommandId])

  React.useEffect(() => {
    if (!highlightCommandId) return
    setBlinkOn(false)
    let endTimeout: ReturnType<typeof setTimeout> | null = null
    const startTimeout = setTimeout(() => {
      setBlinkOn(true)
      endTimeout = setTimeout(() => setBlinkOn(false), 320)
    }, 120)
    return () => {
      clearTimeout(startTimeout)
      if (endTimeout) clearTimeout(endTimeout)
    }
  }, [highlightCommandId])

  const backStyle = { width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.color.surface2, alignItems: 'center' as const, justifyContent: 'center' as const }
  const commands = category?.commands || []

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.color.ground }} edges={['left', 'right']}>
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: padH, paddingTop: padTop, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: tv ? 12 : Math.round(18 * scale) }}>
          {tv ? (
            <TVFocusable onPress={() => navigation.goBack()} focusRadius={22} style={backStyle}>
              <CaretLeft size={22} color={tokens.color.ink} weight="bold" />
            </TVFocusable>
          ) : (
            <PressScale style={backStyle} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Back">
              <CaretLeft size={22} color={tokens.color.ink} weight="bold" />
            </PressScale>
          )}
          <View style={{ flex: 1 }}>
            <ScreenTitle title={category ? categoryName(category) : 'API'} scale={scale} tv={tv} inline />
          </View>
        </View>

        <View style={tv ? { gap: 10 } : { borderRadius: tokens.radius.card, backgroundColor: tokens.color.surface, overflow: 'hidden' }}>
          {commands.map((cmd, index) => {
            const isHighlighted = highlightCommandId === cmd.id
            return (
              <View key={cmd.id}>
                {!tv && index > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tokens.color.line, marginHorizontal: 16 }} />}
                <CommandCard
                  command={cmd}
                  done={doneId === cmd.id}
                  isFavorite={!!favorites.find(f => f.type === 'action' && f.actionId === cmd.id && (!cmd.params || Object.keys(cmd.params).length === 0))}
                  onToggleFavorite={() => {
                    const hasParams = !!cmd.params && Object.keys(cmd.params).length > 0
                    if (hasParams) {
                      setActiveCommandId(cmd.id)
                    } else {
                      toggleActionId(cmd.id)
                    }
                  }}
                  onPress={(id) => {
                    if (hasInput(cmd) || isLookup(id)) {
                      setActiveCommandId(id)
                    } else if (needsConfirmation(id)) {
                      setConfirmCommandId(id)
                    } else {
                      // Everyday commands just run; a check confirms the tap landed.
                      runNow(id)
                    }
                  }}
                />
                {isHighlighted && blinkOn && (
                  <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: tokens.color.accent + '55' }} />
                )}
              </View>
            )
          })}
        </View>
      </ScrollView>

      {activeCommand && (
        <APICommandModal
          visible={!!activeCommand}
          onClose={() => setActiveCommandId(null)}
          command={activeCommand}
          onSaved={() => {
            setActiveCommandId(null)
            navigation.goBack()
          }}
        />
      )}

      <ConfirmRunModal
        visible={!!confirmCommandId}
        title={(() => { const found = category?.commands.find(c => c.id === confirmCommandId); return found ? describeCommand(found).label : 'Run command' })()}
        message={'Are you sure you want to run this command?'}
        onCancel={() => setConfirmCommandId(null)}
        onConfirm={async () => {
          if (confirmCommandId) {
            const id = confirmCommandId
            await runNow(id)
            setConfirmCommandId(null)
          }
        }}
      />
      <ErrorModal visible={!!notice} title="Can't run that" message={notice ?? ''} onClose={() => setNotice(null)} />
    </SafeAreaView>
  )
}

export default APICategoryScreen


