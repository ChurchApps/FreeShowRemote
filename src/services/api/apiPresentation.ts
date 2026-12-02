import { ApiCategoryDef, ApiCommandDef } from './apiSchema'

/** Plain-language names for the raw API ids, so people never have to read `id_select_project`. */
const QUALIFIERS: Record<string, string> = { id: 'By ID', name: 'By name', index: 'By number' }

export const describeCommand = (command: ApiCommandDef): { label: string; qualifier?: string } => {
  let words = command.id.split('_')
  let qualifier: string | undefined
  if (words.length > 1 && QUALIFIERS[words[0]]) {
    qualifier = QUALIFIERS[words[0]]
    words = words.slice(1)
  }
  const sentence = words.join(' ')
  return { label: sentence.charAt(0).toUpperCase() + sentence.slice(1), qualifier }
}

/** Commands that remove things ask first; everything else runs on tap. */
export const needsConfirmation = (commandId: string): boolean => /(^|_)(delete|remove|reset|quit)(_|$)/.test(commandId)

export const hasInput = (command: ApiCommandDef): boolean => !!command.params && Object.keys(command.params).length > 0

/** Commands that read information back open the sheet so the answer can be seen and copied. */
export const isLookup = (commandId: string): boolean => commandId.startsWith('get_')

export const CATEGORY_NAMES: Record<string, string> = {
  PROJECT: 'Project',
  SHOWS: 'Shows',
  PRESENTATION: 'Slides',
  STAGE: 'Stage',
  CLEAR: 'Clear',
  MEDIA: 'Media',
  OVERLAYS: 'Overlays',
  AUDIO: 'Audio',
  TIMERS: 'Timers',
  VISUAL: 'Output style',
  FUNCTIONS: 'Variables',
  OTHER: 'Other',
  ACTION: 'Actions',
  EDIT: 'Edit',
  GET: 'Get info',
}

export const categoryName = (category: Pick<ApiCategoryDef, 'id' | 'label'>): string => CATEGORY_NAMES[category.id] ?? category.label
