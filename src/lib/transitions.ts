import type { TransitionDefinition, TransitionType } from '../types'

export const TRANSITIONS: TransitionDefinition[] = [
  // Fades
  { id: 'fade', name: 'Fade', category: 'fade' },
  { id: 'fadeblack', name: 'Fade to Black', category: 'fade' },
  { id: 'fadewhite', name: 'Fade to White', category: 'fade' },
  { id: 'dissolve', name: 'Dissolve', category: 'fade' },

  // Wipes
  { id: 'wipeleft', name: 'Wipe Left', category: 'wipe' },
  { id: 'wiperight', name: 'Wipe Right', category: 'wipe' },
  { id: 'wipeup', name: 'Wipe Up', category: 'wipe' },
  { id: 'wipedown', name: 'Wipe Down', category: 'wipe' },

  // Slides
  { id: 'slideleft', name: 'Slide Left', category: 'slide' },
  { id: 'slideright', name: 'Slide Right', category: 'slide' },
  { id: 'slideup', name: 'Slide Up', category: 'slide' },
  { id: 'slidedown', name: 'Slide Down', category: 'slide' },

  // Shapes
  { id: 'circleopen', name: 'Circle Open', category: 'shape' },
  { id: 'circleclose', name: 'Circle Close', category: 'shape' },
  { id: 'circlecrop', name: 'Circle Crop', category: 'shape' },
  { id: 'radial', name: 'Radial', category: 'shape' },

  // Other
  { id: 'pixelize', name: 'Pixelize', category: 'other' },
  { id: 'horzopen', name: 'Horizontal Open', category: 'other' },
  { id: 'horzclose', name: 'Horizontal Close', category: 'other' },
  { id: 'vertopen', name: 'Vertical Open', category: 'other' },
  { id: 'vertclose', name: 'Vertical Close', category: 'other' },
  { id: 'smoothleft', name: 'Smooth Left', category: 'other' },
  { id: 'smoothright', name: 'Smooth Right', category: 'other' },
]

export function getTransitionsByCategory(
  category: string
): TransitionDefinition[] {
  if (category === 'all') return TRANSITIONS
  return TRANSITIONS.filter((t) => t.category === category)
}

export function getTransitionById(
  id: TransitionType
): TransitionDefinition | undefined {
  return TRANSITIONS.find((t) => t.id === id)
}

export const TRANSITION_CATEGORIES = ['all', 'fade', 'wipe', 'slide', 'shape', 'other'] as const
