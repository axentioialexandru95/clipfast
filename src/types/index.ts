export interface VideoInfo {
  duration: number
  width: number
  height: number
  fps: number
  codec: string
}

export interface SilentSection {
  start: number
  end: number
  duration: number
}

export interface CutPoint {
  id: string
  time: number
  transition: TransitionType | null
  transitionDuration: number
}

export interface TranscriptionSegment {
  start: number
  end: number
  text: string
}

export interface TranscriptionResult {
  segments: TranscriptionSegment[]
  language: string
  fullText: string
}

export type TransitionType =
  | 'fade'
  | 'fadeblack'
  | 'fadewhite'
  | 'dissolve'
  | 'pixelize'
  | 'wipeleft'
  | 'wiperight'
  | 'wipeup'
  | 'wipedown'
  | 'slideleft'
  | 'slideright'
  | 'slideup'
  | 'slidedown'
  | 'circlecrop'
  | 'circleopen'
  | 'circleclose'
  | 'radial'
  | 'smoothleft'
  | 'smoothright'
  | 'horzopen'
  | 'horzclose'
  | 'vertopen'
  | 'vertclose'

export interface TransitionDefinition {
  id: TransitionType
  name: string
  category: 'fade' | 'wipe' | 'slide' | 'shape' | 'other'
}

export interface SilenceDetectorOptions {
  threshold: number
  minDuration: number
  padding: number
}
