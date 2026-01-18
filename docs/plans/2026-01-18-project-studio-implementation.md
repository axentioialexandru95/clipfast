# Project Studio Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add global business profile and per-project studio settings with AI content generation placeholders.

**Architecture:** Two-layer settings system - global BusinessProfile in localStorage serves as default, ProjectStudioSettings provides per-project overrides. New Zustand store for profile, extended editor store for project settings.

**Tech Stack:** React, TypeScript, Zustand, Tailwind CSS, Lucide icons

---

## Task 1: Add Type Definitions

**Files:**
- Modify: `src/types/index.ts`

**Step 1: Add BusinessProfile and related types**

Add after the existing `TransitionDefinition` interface (around line 141):

```typescript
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
```

**Step 2: Update Project interface**

Find the `Project` interface and add `studioSettings`:

```typescript
export interface Project {
  id: string
  name: string
  version: string
  assets: MediaAsset[]
  sequence: SequenceClip[]
  tracks?: Track[]
  transcription?: TranscriptionResult
  studioSettings?: ProjectStudioSettings  // NEW
  createdAt: string
  modifiedAt: string
}
```

**Step 3: Run build to verify types**

Run: `npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/types/index.ts
git commit -m "feat(types): add BusinessProfile and ProjectStudioSettings types"
```

---

## Task 2: Create Profile Store

**Files:**
- Create: `src/stores/profileStore.ts`

**Step 1: Create the profile store**

```typescript
import { create } from 'zustand'
import type { BusinessProfile } from '../types'

const STORAGE_KEY = 'clipfast_business_profile'

const generateId = () => Math.random().toString(36).substring(2, 9)

const createDefaultProfile = (): BusinessProfile => ({
  id: generateId(),
  name: '',
  characters: [],
  brandColors: {
    primary: '#6366f1',
    secondary: '#8b5cf6',
    accent: '#22c55e',
    background: '#0f172a',
  },
  styleDirection: '',
  thumbnailStyle: 'dramatic',
  creatorName: '',
})

interface ProfileState {
  profile: BusinessProfile | null
  isLoaded: boolean

  loadProfile: () => void
  saveProfile: (profile: BusinessProfile) => void
  updateProfile: (updates: Partial<BusinessProfile>) => void
  clearProfile: () => void
  addCharacter: (name: string, imageData: string) => void
  removeCharacter: (id: string) => void
  updateCharacter: (id: string, updates: Partial<{ name: string; imageData: string }>) => void
  setBrandColors: (colors: Partial<BusinessProfile['brandColors']>) => void
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  isLoaded: false,

  loadProfile: () => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const profile = JSON.parse(stored) as BusinessProfile
        set({ profile, isLoaded: true })
      } catch {
        set({ profile: null, isLoaded: true })
      }
    } else {
      set({ profile: null, isLoaded: true })
    }
  },

  saveProfile: (profile) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
    set({ profile })
  },

  updateProfile: (updates) => {
    const { profile } = get()
    if (!profile) {
      // Create new profile with updates
      const newProfile = { ...createDefaultProfile(), ...updates }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfile))
      set({ profile: newProfile })
    } else {
      const updated = { ...profile, ...updates }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      set({ profile: updated })
    }
  },

  clearProfile: () => {
    localStorage.removeItem(STORAGE_KEY)
    set({ profile: null })
  },

  addCharacter: (name, imageData) => {
    const { profile, updateProfile } = get()
    const newCharacter = {
      id: generateId(),
      name,
      imageData,
    }
    const characters = [...(profile?.characters || []), newCharacter]
    updateProfile({ characters })
  },

  removeCharacter: (id) => {
    const { profile, updateProfile } = get()
    if (!profile) return
    const characters = profile.characters.filter((c) => c.id !== id)
    updateProfile({ characters })
  },

  updateCharacter: (id, updates) => {
    const { profile, updateProfile } = get()
    if (!profile) return
    const characters = profile.characters.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    )
    updateProfile({ characters })
  },

  setBrandColors: (colors) => {
    const { profile, updateProfile } = get()
    const brandColors = {
      ...(profile?.brandColors || createDefaultProfile().brandColors),
      ...colors,
    }
    updateProfile({ brandColors })
  },
}))
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/stores/profileStore.ts
git commit -m "feat(store): add profileStore for global business profile"
```

---

## Task 3: Create Studio Utilities

**Files:**
- Create: `src/lib/studio.ts`

**Step 1: Create studio utility functions**

```typescript
import type { BusinessProfile, Project, ProjectStudioSettings } from '../types'

/**
 * Get the effective profile for a project by merging global + project overrides
 */
export function getEffectiveProfile(
  project: Project | null,
  globalProfile: BusinessProfile | null
): BusinessProfile | null {
  if (!globalProfile) return null

  if (!project?.studioSettings?.useCustomProfile) {
    return globalProfile
  }

  const override = project.studioSettings.profileOverride
  if (!override) return globalProfile

  return {
    ...globalProfile,
    ...override,
    brandColors: {
      ...globalProfile.brandColors,
      ...override.brandColors,
    },
    characters: override.characters ?? globalProfile.characters,
    socialHandles: {
      ...globalProfile.socialHandles,
      ...override.socialHandles,
    },
  }
}

/**
 * Create default studio settings for a new project
 */
export function createDefaultStudioSettings(): ProjectStudioSettings {
  return {
    title: '',
    description: '',
    tags: [],
    generatedThumbnails: [],
    useCustomProfile: false,
  }
}

/**
 * Check if profile is complete enough to use
 */
export function isProfileComplete(profile: BusinessProfile | null): boolean {
  if (!profile) return false
  return !!(profile.name && profile.creatorName)
}

/**
 * Generate a content summary from transcription for AI prompts
 */
export function getContentSummary(transcription: string | undefined, maxLength = 500): string {
  if (!transcription) return ''
  return transcription.slice(0, maxLength).trim()
}
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/lib/studio.ts
git commit -m "feat(lib): add studio utility functions"
```

---

## Task 4: Create AI Placeholder Libraries

**Files:**
- Create: `src/lib/nanoBanana.ts`
- Create: `src/lib/descriptionGenerator.ts`

**Step 1: Create Nano Banana Pro placeholder**

```typescript
// src/lib/nanoBanana.ts

import type { BrandColors } from '../types'

export interface ThumbnailGenerationRequest {
  title: string
  contentSummary: string
  characterPhotos: string[]       // Base64 images
  brandColors: BrandColors
  styleDirection: string
  style: 'dramatic' | 'clean' | 'colorful' | 'minimal'
}

export interface ThumbnailGenerationResult {
  imageData: string
  prompt: string
}

const STORAGE_KEY = 'nanobananapro_api_key'

export function isNanoBananaConfigured(): boolean {
  return !!localStorage.getItem(STORAGE_KEY)
}

export function initNanoBanana(apiKey: string): void {
  localStorage.setItem(STORAGE_KEY, apiKey)
}

export function getNanoBananaApiKey(): string | null {
  return localStorage.getItem(STORAGE_KEY)
}

export function clearNanoBananaApiKey(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function buildThumbnailPrompt(request: ThumbnailGenerationRequest): string {
  return `
YouTube thumbnail, ${request.style} style.
Title: "${request.title}"
Topic: ${request.contentSummary.slice(0, 200)}
Brand colors: ${request.brandColors.primary}, ${request.brandColors.secondary}, ${request.brandColors.accent}
Style: ${request.styleDirection}
Features the creator as the main subject.
High contrast, attention-grabbing, professional quality.
16:9 aspect ratio, 1280x720 pixels.
  `.trim()
}

export async function generateThumbnail(
  request: ThumbnailGenerationRequest,
  _apiKey?: string
): Promise<ThumbnailGenerationResult> {
  const prompt = buildThumbnailPrompt(request)

  // TODO: Implement actual Nano Banana Pro API call
  console.log('[NanoBanana] Would generate thumbnail with prompt:', prompt)
  console.log('[NanoBanana] Character photos:', request.characterPhotos.length)

  throw new Error(
    'Nano Banana Pro integration not yet implemented. ' +
    'Configure the API endpoint in src/lib/nanoBanana.ts'
  )
}
```

**Step 2: Create Description Generator placeholder**

```typescript
// src/lib/descriptionGenerator.ts

import { isGeminiInitialized } from './gemini'

export interface DescriptionRequest {
  transcription: string
  title: string
  tags: string[]
  styleDirection: string
}

export interface GeneratedDescription {
  short: string
  medium: string
  full: string
  suggestedTags: string[]
}

function buildDescriptionPrompt(request: DescriptionRequest): string {
  return `
Create a YouTube video description from this transcript.

Video title: ${request.title}
Creator style: ${request.styleDirection}
Existing tags: ${request.tags.join(', ')}

Transcript (first 3000 chars):
${request.transcription.slice(0, 3000)}

Generate a JSON response with:
{
  "short": "1-2 sentence summary for Twitter/social",
  "medium": "2-3 paragraph YouTube description with key points and call-to-action",
  "full": "Detailed description with timestamps if detectable from transcript",
  "suggestedTags": ["tag1", "tag2", ...] // 5-10 relevant tags
}

Match the creator's voice based on their style direction.
  `.trim()
}

export async function generateDescription(
  request: DescriptionRequest
): Promise<GeneratedDescription> {
  if (!isGeminiInitialized()) {
    throw new Error('Gemini API key required for description generation')
  }

  const prompt = buildDescriptionPrompt(request)
  console.log('[DescriptionGenerator] Would generate with prompt length:', prompt.length)

  // TODO: Implement actual Gemini API call and parse response
  throw new Error(
    'Description generation not yet implemented. ' +
    'Wire up Gemini API call in src/lib/descriptionGenerator.ts'
  )
}

export { buildDescriptionPrompt }
```

**Step 3: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/lib/nanoBanana.ts src/lib/descriptionGenerator.ts
git commit -m "feat(lib): add AI placeholder libraries for thumbnail and description generation"
```

---

## Task 5: Add Studio Settings to Editor Store

**Files:**
- Modify: `src/stores/editorStore.ts`

**Step 1: Add imports**

Add to the imports at the top:

```typescript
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
```

**Step 2: Add state to EditorState interface**

Add after `clipboardClip` in the interface (around line 63):

```typescript
  // Studio Settings
  studioSettings: ProjectStudioSettings | null
```

**Step 3: Add actions to EditorState interface**

Add after clipboard actions (around line 129):

```typescript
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
```

**Step 4: Add initial state**

Add to the initial state (after `clipboardClip: null,`):

```typescript
  studioSettings: null,
```

**Step 5: Update newProject action**

Find `newProject` and update the `set` call to include studioSettings:

```typescript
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
```

**Step 6: Update loadProject action**

Find `loadProject` and update to load studioSettings:

```typescript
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
```

**Step 7: Update closeProject action**

Find `closeProject` and add studioSettings reset:

```typescript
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
```

**Step 8: Add studio settings actions**

Add after the clipboard actions (before the `reset` action):

```typescript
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
```

**Step 9: Update reset action**

Find `reset` and add studioSettings:

```typescript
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
```

**Step 10: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 11: Commit**

```bash
git add src/stores/editorStore.ts
git commit -m "feat(store): add studio settings to editor store"
```

---

## Task 6: Create BrandColorPicker Component

**Files:**
- Create: `src/components/BrandColorPicker.tsx`

**Step 1: Create the component**

```typescript
import type { BrandColors } from '../types'

interface BrandColorPickerProps {
  colors: BrandColors
  onChange: (colors: Partial<BrandColors>) => void
  disabled?: boolean
}

const COLOR_LABELS: Record<keyof BrandColors, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  accent: 'Accent',
  background: 'Background',
}

export function BrandColorPicker({ colors, onChange, disabled }: BrandColorPickerProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(Object.keys(COLOR_LABELS) as Array<keyof BrandColors>).map((key) => (
        <div key={key}>
          <label className="label text-xs mb-1">{COLOR_LABELS[key]}</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={colors[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
              disabled={disabled}
              className="w-8 h-8 rounded cursor-pointer border border-subtle disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <input
              type="text"
              value={colors[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
              disabled={disabled}
              className="input text-xs py-1 flex-1 font-mono"
              placeholder="#000000"
            />
          </div>
        </div>
      ))}
    </div>
  )
}
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/components/BrandColorPicker.tsx
git commit -m "feat(ui): add BrandColorPicker component"
```

---

## Task 7: Create CharacterPhotoUpload Component

**Files:**
- Create: `src/components/CharacterPhotoUpload.tsx`

**Step 1: Create the component**

```typescript
import { useRef } from 'react'
import { Plus, X, User } from 'lucide-react'
import type { CharacterPhoto } from '../types'

interface CharacterPhotoUploadProps {
  characters: CharacterPhoto[]
  onAdd: (name: string, imageData: string) => void
  onRemove: (id: string) => void
  onUpdateName: (id: string, name: string) => void
  disabled?: boolean
  maxCharacters?: number
}

export function CharacterPhotoUpload({
  characters,
  onAdd,
  onRemove,
  onUpdateName,
  disabled,
  maxCharacters = 5,
}: CharacterPhotoUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file')
      return
    }

    // Convert to base64
    const reader = new FileReader()
    reader.onload = () => {
      const imageData = reader.result as string
      onAdd('New Character', imageData)
    }
    reader.readAsDataURL(file)

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const canAddMore = characters.length < maxCharacters

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {characters.map((char) => (
          <div
            key={char.id}
            className="relative group w-20"
          >
            <div className="w-20 h-20 rounded-lg overflow-hidden bg-base border border-subtle">
              {char.imageData ? (
                <img
                  src={char.imageData}
                  alt={char.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <User className="w-8 h-8 text-muted" />
                </div>
              )}
            </div>
            <button
              onClick={() => onRemove(char.id)}
              disabled={disabled}
              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-danger text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0"
            >
              <X className="w-3 h-3" />
            </button>
            <input
              type="text"
              value={char.name}
              onChange={(e) => onUpdateName(char.id, e.target.value)}
              disabled={disabled}
              className="mt-1 w-full text-xs text-center bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-accent rounded px-1"
              placeholder="Name"
            />
          </div>
        ))}

        {canAddMore && (
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="w-20 h-20 rounded-lg border-2 border-dashed border-subtle hover:border-accent flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-5 h-5 text-muted" />
            <span className="text-[10px] text-muted">Add</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      {characters.length === 0 && (
        <p className="text-xs text-muted">
          Add photos of yourself or team members for AI thumbnail generation
        </p>
      )}
    </div>
  )
}
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/components/CharacterPhotoUpload.tsx
git commit -m "feat(ui): add CharacterPhotoUpload component"
```

---

## Task 8: Create BusinessProfileSetup Modal

**Files:**
- Create: `src/components/BusinessProfileSetup.tsx`

**Step 1: Create the component**

```typescript
import { useState, useEffect } from 'react'
import { X, User, Palette, Type, Share2 } from 'lucide-react'
import { useProfileStore } from '../stores/profileStore'
import { BrandColorPicker } from './BrandColorPicker'
import { CharacterPhotoUpload } from './CharacterPhotoUpload'
import type { BusinessProfile } from '../types'

interface BusinessProfileSetupProps {
  onClose: () => void
}

const THUMBNAIL_STYLES = [
  { value: 'dramatic', label: 'Dramatic', desc: 'Bold, high contrast, emotional' },
  { value: 'clean', label: 'Clean', desc: 'Minimal, professional, sleek' },
  { value: 'colorful', label: 'Colorful', desc: 'Vibrant, energetic, playful' },
  { value: 'minimal', label: 'Minimal', desc: 'Simple, text-focused, subtle' },
] as const

export function BusinessProfileSetup({ onClose }: BusinessProfileSetupProps) {
  const { profile, saveProfile, addCharacter, removeCharacter, updateCharacter, setBrandColors } = useProfileStore()

  const [formData, setFormData] = useState<Partial<BusinessProfile>>({
    name: profile?.name || '',
    creatorName: profile?.creatorName || '',
    styleDirection: profile?.styleDirection || '',
    thumbnailStyle: profile?.thumbnailStyle || 'dramatic',
    brandColors: profile?.brandColors || {
      primary: '#6366f1',
      secondary: '#8b5cf6',
      accent: '#22c55e',
      background: '#0f172a',
    },
    socialHandles: profile?.socialHandles || {},
  })

  const handleSave = () => {
    if (!formData.name || !formData.creatorName) {
      alert('Please fill in Profile Name and Creator Name')
      return
    }

    const newProfile: BusinessProfile = {
      id: profile?.id || Math.random().toString(36).substring(2, 9),
      name: formData.name || '',
      creatorName: formData.creatorName || '',
      characters: profile?.characters || [],
      brandColors: formData.brandColors || {
        primary: '#6366f1',
        secondary: '#8b5cf6',
        accent: '#22c55e',
        background: '#0f172a',
      },
      styleDirection: formData.styleDirection || '',
      thumbnailStyle: formData.thumbnailStyle || 'dramatic',
      socialHandles: formData.socialHandles,
    }

    saveProfile(newProfile)
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col"
        style={{ width: '90vw', maxWidth: 600, maxHeight: '85vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between bg-elevated">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-semibold">Business Profile</h2>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Basic Info */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Type className="w-4 h-4" />
              Basic Info
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Profile Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My YouTube Channel"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Creator Name</label>
                <input
                  type="text"
                  value={formData.creatorName}
                  onChange={(e) => setFormData({ ...formData, creatorName: e.target.value })}
                  placeholder="John Doe"
                  className="input"
                />
              </div>
            </div>
          </section>

          {/* Character Photos */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <User className="w-4 h-4" />
              Character Photos
            </div>
            <CharacterPhotoUpload
              characters={profile?.characters || []}
              onAdd={addCharacter}
              onRemove={removeCharacter}
              onUpdateName={(id, name) => updateCharacter(id, { name })}
            />
          </section>

          {/* Brand Colors */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Palette className="w-4 h-4" />
              Brand Colors
            </div>
            <BrandColorPicker
              colors={formData.brandColors!}
              onChange={(colors) =>
                setFormData({ ...formData, brandColors: { ...formData.brandColors!, ...colors } })
              }
            />
          </section>

          {/* Style Direction */}
          <section className="space-y-4">
            <label className="label">Style Direction</label>
            <textarea
              value={formData.styleDirection}
              onChange={(e) => setFormData({ ...formData, styleDirection: e.target.value })}
              placeholder="Bold, energetic, tech-focused. High contrast thumbnails with expressive faces."
              className="input min-h-[80px] resize-y"
            />

            <div>
              <label className="label">Thumbnail Style</label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {THUMBNAIL_STYLES.map((style) => (
                  <button
                    key={style.value}
                    onClick={() => setFormData({ ...formData, thumbnailStyle: style.value })}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      formData.thumbnailStyle === style.value
                        ? 'border-accent bg-accent/10'
                        : 'border-subtle hover:border-accent/50'
                    }`}
                  >
                    <div className="font-medium text-sm">{style.label}</div>
                    <div className="text-xs text-muted">{style.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Social Handles */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Share2 className="w-4 h-4" />
              Social Handles (optional)
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label text-xs">YouTube</label>
                <input
                  type="text"
                  value={formData.socialHandles?.youtube || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialHandles: { ...formData.socialHandles, youtube: e.target.value },
                    })
                  }
                  placeholder="@channel"
                  className="input text-sm"
                />
              </div>
              <div>
                <label className="label text-xs">Twitter</label>
                <input
                  type="text"
                  value={formData.socialHandles?.twitter || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialHandles: { ...formData.socialHandles, twitter: e.target.value },
                    })
                  }
                  placeholder="@handle"
                  className="input text-sm"
                />
              </div>
              <div>
                <label className="label text-xs">Instagram</label>
                <input
                  type="text"
                  value={formData.socialHandles?.instagram || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialHandles: { ...formData.socialHandles, instagram: e.target.value },
                    })
                  }
                  placeholder="@handle"
                  className="input text-sm"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-subtle flex justify-end gap-3 bg-elevated">
          <button onClick={onClose} className="btn">
            Cancel
          </button>
          <button onClick={handleSave} className="btn btn-primary">
            Save Profile
          </button>
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/components/BusinessProfileSetup.tsx
git commit -m "feat(ui): add BusinessProfileSetup modal component"
```

---

## Task 9: Create ProjectStudioPanel Component

**Files:**
- Create: `src/components/ProjectStudioPanel.tsx`

**Step 1: Create the component**

```typescript
import { useState } from 'react'
import { Wand2, X, Plus, ImageIcon, FileText, Loader2 } from 'lucide-react'
import { useEditorStore } from '../stores/editorStore'
import { useProfileStore } from '../stores/profileStore'
import { getEffectiveProfile, isProfileComplete } from '../lib/studio'

interface ProjectStudioPanelProps {
  onOpenThumbnailGenerator: () => void
  onOpenProfileSetup: () => void
}

export function ProjectStudioPanel({
  onOpenThumbnailGenerator,
  onOpenProfileSetup,
}: ProjectStudioPanelProps) {
  const [newTag, setNewTag] = useState('')
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false)

  const {
    project,
    studioSettings,
    transcription,
    setProjectTitle,
    setProjectDescription,
    addProjectTag,
    removeProjectTag,
    setUseCustomProfile,
  } = useEditorStore()

  const { profile } = useProfileStore()

  const effectiveProfile = getEffectiveProfile(project, profile)
  const hasProfile = isProfileComplete(profile)

  const handleAddTag = () => {
    const tag = newTag.trim().toLowerCase()
    if (tag) {
      addProjectTag(tag)
      setNewTag('')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddTag()
    }
  }

  const handleGenerateDescription = async () => {
    if (!transcription?.fullText) {
      alert('No transcription available. Transcribe your video first.')
      return
    }

    setIsGeneratingDescription(true)
    try {
      // TODO: Implement actual description generation
      alert('Description generation not yet implemented. Wire up the Gemini API.')
    } catch (error) {
      console.error('Failed to generate description:', error)
      alert('Failed to generate description')
    } finally {
      setIsGeneratingDescription(false)
    }
  }

  return (
    <div className="p-4 space-y-5">
      {/* Title */}
      <div>
        <label className="label">Title</label>
        <input
          type="text"
          value={studioSettings?.title || ''}
          onChange={(e) => setProjectTitle(e.target.value)}
          placeholder="Enter video title..."
          className="input"
        />
      </div>

      {/* Tags */}
      <div>
        <label className="label">Tags</label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {studioSettings?.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-base rounded text-xs"
            >
              {tag}
              <button
                onClick={() => removeProjectTag(tag)}
                className="hover:text-danger"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add tag..."
            className="input flex-1 text-sm"
          />
          <button onClick={handleAddTag} className="btn btn-sm">
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Description */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="label">Description</label>
          {transcription && (
            <button
              onClick={handleGenerateDescription}
              disabled={isGeneratingDescription}
              className="btn btn-ghost btn-sm text-xs"
            >
              {isGeneratingDescription ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Wand2 className="w-3 h-3" />
              )}
              Generate
            </button>
          )}
        </div>
        <textarea
          value={studioSettings?.description || ''}
          onChange={(e) => setProjectDescription(e.target.value)}
          placeholder="Enter video description..."
          className="input min-h-[100px] resize-y text-sm"
        />
      </div>

      {/* Thumbnail */}
      <div className="pt-4 border-t border-subtle">
        <label className="label mb-2">Thumbnail</label>
        <button
          onClick={onOpenThumbnailGenerator}
          className="btn w-full"
        >
          <ImageIcon className="w-4 h-4" />
          Open Thumbnail Generator
        </button>
      </div>

      {/* Branding */}
      <div className="pt-4 border-t border-subtle">
        <label className="label mb-2">Branding</label>

        {!hasProfile ? (
          <div className="bg-base rounded-lg p-3 text-center">
            <p className="text-sm text-muted mb-2">No business profile set up</p>
            <button onClick={onOpenProfileSetup} className="btn btn-primary btn-sm">
              Setup Profile
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 bg-base rounded-lg">
              <div className="flex -space-x-2">
                {effectiveProfile?.brandColors && (
                  <>
                    <div
                      className="w-6 h-6 rounded-full border-2 border-surface"
                      style={{ backgroundColor: effectiveProfile.brandColors.primary }}
                    />
                    <div
                      className="w-6 h-6 rounded-full border-2 border-surface"
                      style={{ backgroundColor: effectiveProfile.brandColors.secondary }}
                    />
                    <div
                      className="w-6 h-6 rounded-full border-2 border-surface"
                      style={{ backgroundColor: effectiveProfile.brandColors.accent }}
                    />
                  </>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{effectiveProfile?.name}</div>
                <div className="text-xs text-muted truncate">{effectiveProfile?.styleDirection}</div>
              </div>
              <button onClick={onOpenProfileSetup} className="btn btn-ghost btn-sm">
                Edit
              </button>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={studioSettings?.useCustomProfile || false}
                onChange={(e) => setUseCustomProfile(e.target.checked)}
                className="rounded border-subtle"
              />
              <span className="text-sm">Use custom branding for this project</span>
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/components/ProjectStudioPanel.tsx
git commit -m "feat(ui): add ProjectStudioPanel component"
```

---

## Task 10: Integrate into App.tsx

**Files:**
- Modify: `src/App.tsx`

**Step 1: Add imports**

Add to the existing imports:

```typescript
import { useProfileStore } from './stores/profileStore'
import { BusinessProfileSetup } from './components/BusinessProfileSetup'
import { isProfileComplete } from './lib/studio'
```

**Step 2: Add state and effects in App component**

Add after the existing useState declarations (around line 37):

```typescript
  const [showProfileSetup, setShowProfileSetup] = useState(false)
```

Add store usage after the useEditorStore destructuring:

```typescript
  const { profile, loadProfile, isLoaded: isProfileLoaded } = useProfileStore()
```

Add useEffect to load profile on mount (after the keyboard shortcuts hook):

```typescript
  // Load business profile on mount
  useEffect(() => {
    loadProfile()
  }, [loadProfile])
```

**Step 3: Update start screen to show profile card**

Find the start screen section (around line 230, the `if (!project)` block). Replace the features card section with:

```typescript
            {/* Business Profile Card */}
            {isProfileLoaded && (
              <div className="mt-8 p-4 bg-surface rounded-xl border border-subtle">
                {isProfileComplete(profile) ? (
                  <div className="flex items-center gap-4">
                    <div className="flex -space-x-2">
                      {profile?.brandColors && (
                        <>
                          <div
                            className="w-8 h-8 rounded-full border-2 border-surface"
                            style={{ backgroundColor: profile.brandColors.primary }}
                          />
                          <div
                            className="w-8 h-8 rounded-full border-2 border-surface"
                            style={{ backgroundColor: profile.brandColors.secondary }}
                          />
                        </>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">{profile?.name}</div>
                      <div className="text-sm text-muted">{profile?.creatorName}</div>
                    </div>
                    <button
                      onClick={() => setShowProfileSetup(true)}
                      className="btn btn-sm"
                    >
                      Edit Profile
                    </button>
                  </div>
                ) : (
                  <div className="text-center">
                    <h3 className="text-sm font-medium mb-2">Set Up Your Brand</h3>
                    <p className="text-xs text-muted mb-3">
                      Add your photo and brand colors to auto-apply to all projects
                    </p>
                    <button
                      onClick={() => setShowProfileSetup(true)}
                      className="btn btn-primary btn-sm"
                    >
                      Setup Profile
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 p-4 bg-surface rounded-xl border border-subtle">
              <h3 className="text-sm font-medium mb-3 text-secondary">Features</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-base rounded-lg">
                  <div className="text-2xl mb-1">🔇</div>
                  <div className="text-xs text-muted">Silence Removal</div>
                </div>
                <div className="p-3 bg-base rounded-lg">
                  <div className="text-2xl mb-1">🤖</div>
                  <div className="text-xs text-muted">AI Captions</div>
                </div>
                <div className="p-3 bg-base rounded-lg">
                  <div className="text-2xl mb-1">✨</div>
                  <div className="text-xs text-muted">20+ Transitions</div>
                </div>
              </div>
            </div>
```

**Step 4: Add profile setup modal to start screen**

Add before the closing `</div>` of the start screen (before the new project dialog):

```typescript
        {/* Business Profile Setup */}
        {showProfileSetup && (
          <BusinessProfileSetup onClose={() => setShowProfileSetup(false)} />
        )}
```

**Step 5: Add profile button to editor header**

Find the header buttons section in the editor view (around line 377). Add a profile settings button after the Close button:

```typescript
          <button
            onClick={() => setShowProfileSetup(true)}
            className="btn btn-ghost btn-sm"
            title="Business Profile"
          >
            <User className="w-4 h-4" />
          </button>
```

Don't forget to add User to the lucide imports:

```typescript
import {
  FilmIcon,
  FolderOpen,
  Plus,
  Save,
  Download,
  X,
  AlertTriangle,
  Loader2,
  ImageIcon,
  User,
} from 'lucide-react'
```

**Step 6: Add profile setup modal to editor view**

Add the modal at the end of the editor return, before the closing `</div>`:

```typescript
      {/* Business Profile Setup */}
      {showProfileSetup && (
        <BusinessProfileSetup onClose={() => setShowProfileSetup(false)} />
      )}
```

**Step 7: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 8: Commit**

```bash
git add src/App.tsx
git commit -m "feat(app): integrate business profile setup and start screen"
```

---

## Task 11: Add Studio Tab to ControlPanelNew

**Files:**
- Modify: `src/components/ControlPanelNew.tsx`

**Step 1: Read current file and add imports**

Add imports at the top:

```typescript
import { ProjectStudioPanel } from './ProjectStudioPanel'
```

**Step 2: Add Studio tab**

Find where tabs are defined and add 'studio' to the tab type and tabs array. Then add the ProjectStudioPanel to render when the studio tab is active.

The specific changes depend on the current ControlPanelNew structure - add a 'Studio' tab that renders the ProjectStudioPanel component with the necessary props.

**Step 3: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/components/ControlPanelNew.tsx
git commit -m "feat(ui): add Studio tab to control panel"
```

---

## Task 12: Update Filesystem to Save Studio Settings

**Files:**
- Modify: `src/lib/filesystem.ts`

**Step 1: Update saveProject function**

Ensure the saveProject function includes studioSettings when saving:

```typescript
// In the project data that gets saved to project.json
const projectData = {
  ...project,
  studioSettings: project.studioSettings,
}
```

**Step 2: Run build to verify**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/lib/filesystem.ts
git commit -m "feat(filesystem): persist studio settings in project.json"
```

---

## Task 13: Final Build Verification

**Step 1: Run full build**

Run: `npm run build`
Expected: Build succeeds with no errors

**Step 2: Run dev server test (manual)**

Tell user: Run `npm run dev` and verify:
- Start screen shows business profile card
- Can open and save business profile
- New projects get default studio settings
- Studio tab appears in control panel
- Settings persist after reload

**Step 3: Final commit**

```bash
git add -A
git commit -m "feat: complete Project Studio implementation

- Global BusinessProfile for consistent branding
- Per-project StudioSettings with override support
- Character photo upload component
- Brand color picker component
- AI generation placeholders (Nano Banana Pro, Gemini)
- Studio tab in control panel
- Profile setup modal on start screen"
```

---

## Summary

| Task | Component | Status |
|------|-----------|--------|
| 1 | Type definitions | |
| 2 | Profile store | |
| 3 | Studio utilities | |
| 4 | AI placeholders | |
| 5 | Editor store updates | |
| 6 | BrandColorPicker | |
| 7 | CharacterPhotoUpload | |
| 8 | BusinessProfileSetup modal | |
| 9 | ProjectStudioPanel | |
| 10 | App.tsx integration | |
| 11 | ControlPanelNew Studio tab | |
| 12 | Filesystem persistence | |
| 13 | Final verification | |
