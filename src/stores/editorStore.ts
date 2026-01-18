import { create } from 'zustand'
import type {
  VideoInfo,
  SilentSection,
  CutPoint,
  TranscriptionResult,
  TransitionType,
} from '../types'

interface EditorState {
  // Video
  videoFile: File | null
  videoUrl: string | null
  videoInfo: VideoInfo | null
  currentTime: number
  isPlaying: boolean

  // Analysis
  silentSections: SilentSection[]
  isAnalyzing: boolean

  // Editing
  cutPoints: CutPoint[]
  selectedCutPoint: string | null

  // Transcription
  transcription: TranscriptionResult | null
  isTranscribing: boolean

  // Export
  isExporting: boolean
  exportProgress: number

  // FFmpeg
  ffmpegLoaded: boolean
  ffmpegLoading: boolean

  // Actions
  setVideoFile: (file: File | null) => void
  setVideoInfo: (info: VideoInfo | null) => void
  setCurrentTime: (time: number) => void
  setIsPlaying: (playing: boolean) => void
  setSilentSections: (sections: SilentSection[]) => void
  setIsAnalyzing: (analyzing: boolean) => void
  addCutPoint: (time: number) => void
  removeCutPoint: (id: string) => void
  updateCutPoint: (id: string, updates: Partial<CutPoint>) => void
  setSelectedCutPoint: (id: string | null) => void
  setTransitionForCutPoint: (
    id: string,
    transition: TransitionType,
    duration: number
  ) => void
  applyTransitionToAll: (transition: TransitionType, duration: number) => void
  autoGenerateCutPoints: () => void
  setTranscription: (result: TranscriptionResult | null) => void
  setIsTranscribing: (transcribing: boolean) => void
  setIsExporting: (exporting: boolean) => void
  setExportProgress: (progress: number) => void
  setFFmpegLoaded: (loaded: boolean) => void
  setFFmpegLoading: (loading: boolean) => void
  reset: () => void
}

const generateId = () => Math.random().toString(36).substring(2, 9)

export const useEditorStore = create<EditorState>((set, get) => ({
  // Initial state
  videoFile: null,
  videoUrl: null,
  videoInfo: null,
  currentTime: 0,
  isPlaying: false,
  silentSections: [],
  isAnalyzing: false,
  cutPoints: [],
  selectedCutPoint: null,
  transcription: null,
  isTranscribing: false,
  isExporting: false,
  exportProgress: 0,
  ffmpegLoaded: false,
  ffmpegLoading: false,

  // Actions
  setVideoFile: (file) => {
    const prevUrl = get().videoUrl
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl)
    }
    set({
      videoFile: file,
      videoUrl: file ? URL.createObjectURL(file) : null,
      silentSections: [],
      cutPoints: [],
      transcription: null,
    })
  },

  setVideoInfo: (info) => set({ videoInfo: info }),
  setCurrentTime: (time) => set({ currentTime: time }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setSilentSections: (sections) => set({ silentSections: sections }),
  setIsAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),

  addCutPoint: (time) => {
    const { cutPoints } = get()
    // Don't add duplicate cut points at same time
    if (cutPoints.some((cp) => Math.abs(cp.time - time) < 0.1)) return

    set({
      cutPoints: [
        ...cutPoints,
        {
          id: generateId(),
          time,
          transition: null,
          transitionDuration: 0.5,
        },
      ].sort((a, b) => a.time - b.time),
    })
  },

  removeCutPoint: (id) => {
    set({ cutPoints: get().cutPoints.filter((cp) => cp.id !== id) })
  },

  updateCutPoint: (id, updates) => {
    set({
      cutPoints: get().cutPoints.map((cp) =>
        cp.id === id ? { ...cp, ...updates } : cp
      ),
    })
  },

  setSelectedCutPoint: (id) => set({ selectedCutPoint: id }),

  setTransitionForCutPoint: (id, transition, duration) => {
    set({
      cutPoints: get().cutPoints.map((cp) =>
        cp.id === id
          ? { ...cp, transition, transitionDuration: duration }
          : cp
      ),
    })
  },

  applyTransitionToAll: (transition, duration) => {
    set({
      cutPoints: get().cutPoints.map((cp) => ({
        ...cp,
        transition,
        transitionDuration: duration,
      })),
    })
  },

  autoGenerateCutPoints: () => {
    const { silentSections, videoInfo } = get()
    if (!videoInfo) return

    // Generate cut points at the end of each silent section
    const newCutPoints: CutPoint[] = silentSections.map((section) => ({
      id: generateId(),
      time: section.end,
      transition: 'fade' as TransitionType,
      transitionDuration: 0.5,
    }))

    set({ cutPoints: newCutPoints })
  },

  setTranscription: (result) => set({ transcription: result }),
  setIsTranscribing: (transcribing) => set({ isTranscribing: transcribing }),
  setIsExporting: (exporting) => set({ isExporting: exporting }),
  setExportProgress: (progress) => set({ exportProgress: progress }),
  setFFmpegLoaded: (loaded) => set({ ffmpegLoaded: loaded }),
  setFFmpegLoading: (loading) => set({ ffmpegLoading: loading }),

  reset: () => {
    const prevUrl = get().videoUrl
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl)
    }
    set({
      videoFile: null,
      videoUrl: null,
      videoInfo: null,
      currentTime: 0,
      isPlaying: false,
      silentSections: [],
      isAnalyzing: false,
      cutPoints: [],
      selectedCutPoint: null,
      transcription: null,
      isTranscribing: false,
      isExporting: false,
      exportProgress: 0,
    })
  },
}))
