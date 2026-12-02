import {
  DotsThree,
  DownloadSimple,
  Eraser,
  FilmStrip,
  Folders,
  Lightning,
  Monitor,
  Palette,
  PencilSimple,
  PlayCircle,
  Presentation,
  SpeakerHigh,
  Stack,
  Timer,
  Wrench,
} from 'phosphor-react-native'
import React from 'react'
import { tokens } from '../../theme/tokens'

const ICONS: Record<string, React.ComponentType<{ size?: number; color?: string; weight?: 'bold' }>> = {
  PROJECT: Folders,
  SHOWS: Presentation,
  PRESENTATION: PlayCircle,
  STAGE: Monitor,
  CLEAR: Eraser,
  MEDIA: FilmStrip,
  OVERLAYS: Stack,
  AUDIO: SpeakerHigh,
  TIMERS: Timer,
  VISUAL: Palette,
  FUNCTIONS: Wrench,
  OTHER: DotsThree,
  ACTION: Lightning,
  EDIT: PencilSimple,
  GET: DownloadSimple,
}

export const categoryIcon = (id: string, size = 20): React.ReactNode => {
  const Icon = ICONS[id] ?? DotsThree
  return <Icon size={size} color={tokens.color.ink} weight="bold" />
}
