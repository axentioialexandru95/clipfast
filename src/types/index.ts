// ============================================
// MEDIA ASSET - A source file in the library
// ============================================
export interface MediaAsset {
  id: string
  relativePath: string          // e.g., "media/clip1.mp4"
  handle?: FileSystemFileHandle // Browser file handle
  url: string                   // Object URL for playback
  name: string
  duration: number
  width: number
  height: number
  fps: number
  codec: string
  thumbnail?: string            // Base64 data URL
  silentSections?: SilentSection[]
}

// ============================================
// SEQUENCE CLIP - A clip placed in the timeline
// ============================================
export interface SequenceClip {
  id: string
  assetId: string              // References MediaAsset.id
  inPoint: number              // Start time in source
  outPoint: number             // End time in source
  transition?: ClipTransition  // Transition TO next clip
}

export interface ClipTransition {
  type: TransitionType
  duration: number
}

// ============================================
// PROJECT - The complete project state
// ============================================
export interface Project {
  id: string
  name: string
  version: string
  assets: MediaAsset[]
  sequence: SequenceClip[]     // Ordered = timeline order
  transcription?: TranscriptionResult
  studioSettings?: ProjectStudioSettings  // Per-project studio settings
  createdAt: string
  modifiedAt: string
}

// Project metadata stored in folder handle
export interface ProjectFolder {
  handle: FileSystemDirectoryHandle
  path: string
}

// ============================================
// LEGACY TYPES (kept for compatibility)
// ============================================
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

// ============================================
// TRANSITIONS
// ============================================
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

// ============================================
// BUSINESS PROFILE - Global branding settings
// ============================================
export interface CharacterPhoto {
  id: string
  name: string                    // "Me", "Co-host", etc.
  imageData: string               // Base64 data URL
}

export interface BrandColors {
  primary: string                 // Hex color
  secondary: string
  accent: string
  background: string
}

export interface BusinessProfile {
  id: string
  name: string                    // "My YouTube Channel"
  characters: CharacterPhoto[]
  brandColors: BrandColors
  styleDirection: string          // "Bold, energetic, tech-focused"
  thumbnailStyle: 'dramatic' | 'clean' | 'colorful' | 'minimal'
  creatorName: string
  socialHandles?: {
    youtube?: string
    twitter?: string
    instagram?: string
  }
}

// ============================================
// PROJECT STUDIO SETTINGS
// ============================================
export interface GeneratedThumbnail {
  id: string
  prompt: string
  imageData: string
  createdAt: string
}

export interface ProjectStudioSettings {
  title: string
  description: string
  tags: string[]
  generatedThumbnails: GeneratedThumbnail[]
  useCustomProfile: boolean
  profileOverride?: Partial<BusinessProfile>
}

// ============================================
// SILENCE DETECTION
// ============================================
export interface SilenceDetectorOptions {
  threshold: number
  minDuration: number
  padding: number
}

// ============================================
// FILE SYSTEM ACCESS API - Window extensions
// ============================================
// Note: FileSystemHandle types are built into TypeScript lib.dom
// We only need to extend Window for the picker methods

declare global {
  interface Window {
    showDirectoryPicker?: (options?: DirectoryPickerOptions) => Promise<FileSystemDirectoryHandle>
    showOpenFilePicker?: (options?: OpenFilePickerOptions) => Promise<FileSystemFileHandle[]>
  }
}

interface DirectoryPickerOptions {
  id?: string
  mode?: 'read' | 'readwrite'
  startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos'
}

interface OpenFilePickerOptions {
  multiple?: boolean
  types?: Array<{
    description?: string
    accept: Record<string, string[]>
  }>
}

export {}
