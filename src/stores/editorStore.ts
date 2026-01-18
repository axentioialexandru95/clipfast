import { create } from 'zustand'
import type {
  Project,
  MediaAsset,
  SequenceClip,
  ClipTransition,
  SilentSection,
  TranscriptionResult,
  TransitionType,
  ProjectFolder,
  ProjectStudioSettings,
  GeneratedThumbnail,
} from '../types'
import { createDefaultStudioSettings } from '../lib/studio'

interface EditorState {
  // Project
  project: Project | null
  projectFolder: ProjectFolder | null
  isDirty: boolean

  // Media Library
  assets: MediaAsset[]
  selectedAssetId: string | null

  // Sequence
  sequence: SequenceClip[]
  selectedClipId: string | null

  // Playback
  currentTime: number
  isPlaying: boolean
  previewMode: 'clip' | 'sequence'  // Preview single clip or full sequence

  // Analysis
  isAnalyzing: boolean

  // Transcription
  transcription: TranscriptionResult | null
  isTranscribing: boolean

  // Export
  isExporting: boolean
  exportProgress: number
  exportStage: string

  // Studio Settings
  studioSettings: ProjectStudioSettings | null

  // FFmpeg
  ffmpegLoaded: boolean
  ffmpegLoading: boolean

  // Computed
  getAssetById: (id: string) => MediaAsset | undefined
  getClipById: (id: string) => SequenceClip | undefined
  getSelectedAsset: () => MediaAsset | undefined
  getSelectedClip: () => SequenceClip | undefined
  getSequenceDuration: () => number
  getClipDuration: (clip: SequenceClip) => number

  // Project Actions
  newProject: (name: string, folder: ProjectFolder) => void
  loadProject: (project: Project, folder: ProjectFolder) => void
  closeProject: () => void
  setProjectName: (name: string) => void
  markDirty: () => void
  markClean: () => void

  // Asset Actions
  addAsset: (asset: MediaAsset) => void
  removeAsset: (id: string) => void
  updateAsset: (id: string, updates: Partial<MediaAsset>) => void
  setSelectedAsset: (id: string | null) => void
  setAssetSilentSections: (id: string, sections: SilentSection[]) => void

  // Sequence Actions
  addClipToSequence: (assetId: string, atIndex?: number) => void
  removeClipFromSequence: (clipId: string) => void
  moveClip: (clipId: string, toIndex: number) => void
  updateClip: (clipId: string, updates: Partial<SequenceClip>) => void
  setSelectedClip: (id: string | null) => void
  setClipInOut: (clipId: string, inPoint: number, outPoint: number) => void
  setClipTransition: (clipId: string, transition: ClipTransition | undefined) => void
  applyTransitionToAll: (type: TransitionType, duration: number) => void
  splitClipAtTime: (clipId: string, splitTime: number) => void
  clearSequence: () => void

  // Playback Actions
  setCurrentTime: (time: number) => void
  setIsPlaying: (playing: boolean) => void
  setPreviewMode: (mode: 'clip' | 'sequence') => void

  // Analysis Actions
  setIsAnalyzing: (analyzing: boolean) => void
  autoGenerateCutsFromSilence: (assetId: string) => void

  // Transcription Actions
  setTranscription: (result: TranscriptionResult | null) => void
  setIsTranscribing: (transcribing: boolean) => void

  // Export Actions
  setIsExporting: (exporting: boolean) => void
  setExportProgress: (progress: number) => void
  setExportStage: (stage: string) => void

  // FFmpeg Actions
  setFFmpegLoaded: (loaded: boolean) => void
  setFFmpegLoading: (loading: boolean) => void

  // Studio Settings Actions
  initStudioSettings: () => void
  setStudioSettings: (settings: Partial<ProjectStudioSettings>) => void
  setProjectTitle: (title: string) => void
  setProjectDescription: (description: string) => void
  addProjectTag: (tag: string) => void
  removeProjectTag: (tag: string) => void
  addGeneratedThumbnail: (thumbnail: GeneratedThumbnail) => void
  removeGeneratedThumbnail: (id: string) => void
  setUseCustomProfile: (useCustom: boolean) => void

  // Full Reset
  reset: () => void
}

const generateId = () => Math.random().toString(36).substring(2, 9)

const createEmptyProject = (name: string): Project => ({
  id: generateId(),
  name,
  version: '1.0',
  assets: [],
  sequence: [],
  createdAt: new Date().toISOString(),
  modifiedAt: new Date().toISOString(),
})

export const useEditorStore = create<EditorState>((set, get) => ({
  // Initial state
  project: null,
  projectFolder: null,
  isDirty: false,
  assets: [],
  selectedAssetId: null,
  sequence: [],
  selectedClipId: null,
  currentTime: 0,
  isPlaying: false,
  previewMode: 'sequence',
  isAnalyzing: false,
  transcription: null,
  isTranscribing: false,
  isExporting: false,
  exportProgress: 0,
  exportStage: '',
  ffmpegLoaded: false,
  ffmpegLoading: false,
  studioSettings: null,

  // Computed getters
  getAssetById: (id) => get().assets.find((a) => a.id === id),
  getClipById: (id) => get().sequence.find((c) => c.id === id),
  getSelectedAsset: () => {
    const { assets, selectedAssetId } = get()
    return assets.find((a) => a.id === selectedAssetId)
  },
  getSelectedClip: () => {
    const { sequence, selectedClipId } = get()
    return sequence.find((c) => c.id === selectedClipId)
  },
  getSequenceDuration: () => {
    const { sequence } = get()
    return sequence.reduce((total, clip) => {
      const duration = clip.outPoint - clip.inPoint
      return total + duration
    }, 0)
  },
  getClipDuration: (clip) => clip.outPoint - clip.inPoint,

  // Project Actions
  newProject: (name, folder) => {
    const project = createEmptyProject(name)
    set({
      project,
      projectFolder: folder,
      assets: [],
      sequence: [],
      selectedAssetId: null,
      selectedClipId: null,
      currentTime: 0,
      transcription: null,
      isDirty: false,
      studioSettings: createDefaultStudioSettings(),
    })
  },

  loadProject: (project, folder) => {
    // Revoke old URLs
    get().assets.forEach((a) => {
      if (a.url) URL.revokeObjectURL(a.url)
    })

    set({
      project,
      projectFolder: folder,
      assets: project.assets,
      sequence: project.sequence,
      transcription: project.transcription || null,
      studioSettings: project.studioSettings || createDefaultStudioSettings(),
      selectedAssetId: null,
      selectedClipId: null,
      currentTime: 0,
      isDirty: false,
    })
  },

  closeProject: () => {
    get().assets.forEach((a) => {
      if (a.url) URL.revokeObjectURL(a.url)
    })

    set({
      project: null,
      projectFolder: null,
      assets: [],
      sequence: [],
      selectedAssetId: null,
      selectedClipId: null,
      currentTime: 0,
      transcription: null,
      isDirty: false,
      studioSettings: null,
    })
  },

  setProjectName: (name) => {
    const { project } = get()
    if (!project) return
    set({
      project: { ...project, name, modifiedAt: new Date().toISOString() },
      isDirty: true,
    })
  },

  markDirty: () => set({ isDirty: true }),
  markClean: () => set({ isDirty: false }),

  // Asset Actions
  addAsset: (asset) => {
    set((state) => ({
      assets: [...state.assets, asset],
      isDirty: true,
    }))
  },

  removeAsset: (id) => {
    const { sequence } = get()
    // Also remove any clips using this asset
    const newSequence = sequence.filter((c) => c.assetId !== id)

    set((state) => ({
      assets: state.assets.filter((a) => a.id !== id),
      sequence: newSequence,
      selectedAssetId: state.selectedAssetId === id ? null : state.selectedAssetId,
      isDirty: true,
    }))
  },

  updateAsset: (id, updates) => {
    set((state) => ({
      assets: state.assets.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      isDirty: true,
    }))
  },

  setSelectedAsset: (id) => set({ selectedAssetId: id }),

  setAssetSilentSections: (id, sections) => {
    set((state) => ({
      assets: state.assets.map((a) =>
        a.id === id ? { ...a, silentSections: sections } : a
      ),
      isDirty: true,
    }))
  },

  // Sequence Actions
  addClipToSequence: (assetId, atIndex) => {
    const asset = get().assets.find((a) => a.id === assetId)
    if (!asset) return

    const newClip: SequenceClip = {
      id: generateId(),
      assetId,
      inPoint: 0,
      outPoint: asset.duration,
    }

    set((state) => {
      const newSequence = [...state.sequence]
      if (atIndex !== undefined && atIndex >= 0 && atIndex <= newSequence.length) {
        newSequence.splice(atIndex, 0, newClip)
      } else {
        newSequence.push(newClip)
      }
      return { sequence: newSequence, isDirty: true }
    })
  },

  removeClipFromSequence: (clipId) => {
    set((state) => ({
      sequence: state.sequence.filter((c) => c.id !== clipId),
      selectedClipId: state.selectedClipId === clipId ? null : state.selectedClipId,
      isDirty: true,
    }))
  },

  moveClip: (clipId, toIndex) => {
    set((state) => {
      const currentIndex = state.sequence.findIndex((c) => c.id === clipId)
      if (currentIndex === -1 || currentIndex === toIndex) return state

      const newSequence = [...state.sequence]
      const [clip] = newSequence.splice(currentIndex, 1)
      newSequence.splice(toIndex, 0, clip)

      return { sequence: newSequence, isDirty: true }
    })
  },

  updateClip: (clipId, updates) => {
    set((state) => ({
      sequence: state.sequence.map((c) =>
        c.id === clipId ? { ...c, ...updates } : c
      ),
      isDirty: true,
    }))
  },

  setSelectedClip: (id) => set({ selectedClipId: id }),

  setClipInOut: (clipId, inPoint, outPoint) => {
    set((state) => ({
      sequence: state.sequence.map((c) =>
        c.id === clipId ? { ...c, inPoint, outPoint } : c
      ),
      isDirty: true,
    }))
  },

  setClipTransition: (clipId, transition) => {
    set((state) => ({
      sequence: state.sequence.map((c) =>
        c.id === clipId ? { ...c, transition } : c
      ),
      isDirty: true,
    }))
  },

  applyTransitionToAll: (type, duration) => {
    set((state) => ({
      sequence: state.sequence.map((c, i) =>
        // Don't add transition to last clip
        i < state.sequence.length - 1
          ? { ...c, transition: { type, duration } }
          : { ...c, transition: undefined }
      ),
      isDirty: true,
    }))
  },

  splitClipAtTime: (clipId, splitTime) => {
    const state = get()
    const clipIndex = state.sequence.findIndex((c) => c.id === clipId)
    if (clipIndex === -1) return

    const clip = state.sequence[clipIndex]
    const clipDuration = clip.outPoint - clip.inPoint

    // splitTime is relative to clip start (0 to clipDuration)
    if (splitTime <= 0 || splitTime >= clipDuration) return

    const absoluteSplitPoint = clip.inPoint + splitTime

    // Create two new clips
    const firstClip: SequenceClip = {
      ...clip,
      id: generateId(),
      outPoint: absoluteSplitPoint,
    }

    const secondClip: SequenceClip = {
      id: generateId(),
      assetId: clip.assetId,
      inPoint: absoluteSplitPoint,
      outPoint: clip.outPoint,
      transition: clip.transition,
    }

    // Replace original clip with the two new clips
    const newSequence = [...state.sequence]
    newSequence.splice(clipIndex, 1, firstClip, secondClip)

    set({ sequence: newSequence, isDirty: true })
  },

  clearSequence: () => {
    set({ sequence: [], selectedClipId: null, isDirty: true })
  },

  // Playback Actions
  setCurrentTime: (time) => set({ currentTime: time }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setPreviewMode: (mode) => set({ previewMode: mode }),

  // Analysis Actions
  setIsAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),

  autoGenerateCutsFromSilence: (assetId) => {
    const asset = get().assets.find((a) => a.id === assetId)
    if (!asset?.silentSections?.length) return

    // Generate clips from speech sections (gaps between silences)
    const silences = asset.silentSections
    const clips: SequenceClip[] = []

    let lastEnd = 0
    for (const silence of silences) {
      if (silence.start > lastEnd) {
        // Speech section before this silence
        clips.push({
          id: generateId(),
          assetId,
          inPoint: lastEnd,
          outPoint: silence.start,
          transition: { type: 'fade', duration: 0.3 },
        })
      }
      lastEnd = silence.end
    }

    // Add final section if there's content after last silence
    if (lastEnd < asset.duration) {
      clips.push({
        id: generateId(),
        assetId,
        inPoint: lastEnd,
        outPoint: asset.duration,
      })
    }

    set({ sequence: clips, isDirty: true })
  },

  // Transcription Actions
  setTranscription: (result) => set({ transcription: result, isDirty: true }),
  setIsTranscribing: (transcribing) => set({ isTranscribing: transcribing }),

  // Export Actions
  setIsExporting: (exporting) => set({ isExporting: exporting }),
  setExportProgress: (progress) => set({ exportProgress: progress }),
  setExportStage: (stage) => set({ exportStage: stage }),

  // FFmpeg Actions
  setFFmpegLoaded: (loaded) => set({ ffmpegLoaded: loaded }),
  setFFmpegLoading: (loading) => set({ ffmpegLoading: loading }),

  // Studio Settings Actions
  initStudioSettings: () => {
    const { studioSettings } = get()
    if (!studioSettings) {
      set({ studioSettings: createDefaultStudioSettings() })
    }
  },

  setStudioSettings: (settings) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: { ...current, ...settings },
      isDirty: true,
    })
  },

  setProjectTitle: (title) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: { ...current, title },
      isDirty: true,
    })
  },

  setProjectDescription: (description) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: { ...current, description },
      isDirty: true,
    })
  },

  addProjectTag: (tag) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    if (current.tags.includes(tag)) return
    set({
      studioSettings: { ...current, tags: [...current.tags, tag] },
      isDirty: true,
    })
  },

  removeProjectTag: (tag) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: { ...current, tags: current.tags.filter((t) => t !== tag) },
      isDirty: true,
    })
  },

  addGeneratedThumbnail: (thumbnail) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: {
        ...current,
        generatedThumbnails: [...current.generatedThumbnails, thumbnail],
      },
      isDirty: true,
    })
  },

  removeGeneratedThumbnail: (id) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: {
        ...current,
        generatedThumbnails: current.generatedThumbnails.filter((t) => t.id !== id),
      },
      isDirty: true,
    })
  },

  setUseCustomProfile: (useCustom) => {
    const current = get().studioSettings || createDefaultStudioSettings()
    set({
      studioSettings: { ...current, useCustomProfile: useCustom },
      isDirty: true,
    })
  },

  // Full Reset
  reset: () => {
    get().assets.forEach((a) => {
      if (a.url) URL.revokeObjectURL(a.url)
    })

    set({
      project: null,
      projectFolder: null,
      isDirty: false,
      assets: [],
      selectedAssetId: null,
      sequence: [],
      selectedClipId: null,
      currentTime: 0,
      isPlaying: false,
      previewMode: 'sequence',
      isAnalyzing: false,
      transcription: null,
      isTranscribing: false,
      isExporting: false,
      exportProgress: 0,
      exportStage: '',
      studioSettings: null,
    })
  },
}))
