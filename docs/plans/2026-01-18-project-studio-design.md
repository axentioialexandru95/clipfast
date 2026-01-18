# Project Studio Design

**Goal**: Add business branding, character references, and AI-powered content generation to ClipFast.

**Status**: DESIGN COMPLETE - Ready for implementation

---

## Overview

Project Studio adds two layers of creative settings:

1. **Global Business Profile** - Set once, applies to all projects
2. **Project Studio Settings** - Per-project content + optional overrides

This enables consistent branding across projects while allowing customization when needed.

---

## Data Model

### Global Business Profile

Stored in `localStorage['clipfast_business_profile']`

```typescript
// src/types/index.ts

export interface BusinessProfile {
  id: string
  name: string                    // "My YouTube Channel", "Agency X"

  // Character references (creator, team members)
  characters: CharacterPhoto[]

  // Brand identity
  brandColors: {
    primary: string               // Hex color
    secondary: string
    accent: string
    background: string
  }

  // Default style
  styleDirection: string          // "Bold, energetic, tech-focused"
  thumbnailStyle: 'dramatic' | 'clean' | 'colorful' | 'minimal'

  // Contact/attribution
  creatorName: string
  socialHandles?: {
    youtube?: string
    twitter?: string
    instagram?: string
  }
}

export interface CharacterPhoto {
  id: string
  name: string                    // "Me", "Co-host", etc.
  imageData: string               // Base64 data URL
}
```

### Project Studio Settings

Added to `Project` interface:

```typescript
export interface ProjectStudioSettings {
  // Content-specific (always per-project)
  title: string
  description: string
  tags: string[]
  generatedThumbnails: GeneratedThumbnail[]

  // Optional overrides (null = use global profile)
  useCustomProfile: boolean
  profileOverride?: Partial<BusinessProfile>
}

export interface GeneratedThumbnail {
  id: string
  prompt: string
  imageData: string               // Base64 data URL
  createdAt: string
}

// Updated Project interface
export interface Project {
  id: string
  name: string
  version: string
  assets: MediaAsset[]
  sequence: SequenceClip[]
  tracks?: Track[]
  transcription?: TranscriptionResult
  studioSettings?: ProjectStudioSettings  // NEW - optional for backwards compat
  createdAt: string
  modifiedAt: string
}
```

### Profile Resolution

```typescript
// src/lib/studio.ts

export function getEffectiveProfile(
  project: Project,
  globalProfile: BusinessProfile | null
): BusinessProfile | null {
  if (!globalProfile) return null

  if (!project.studioSettings?.useCustomProfile) {
    return globalProfile  // Use global as-is
  }

  // Merge: project overrides win
  return {
    ...globalProfile,
    ...project.studioSettings.profileOverride,
    brandColors: {
      ...globalProfile.brandColors,
      ...project.studioSettings.profileOverride?.brandColors,
    },
    characters: project.studioSettings.profileOverride?.characters
      ?? globalProfile.characters,
  }
}
```

---

## UI Components

### New Files to Create

| Component | Location | Purpose |
|-----------|----------|---------|
| `BusinessProfileSetup.tsx` | `src/components/` | Global profile setup modal |
| `BusinessProfilePanel.tsx` | `src/components/` | Quick edit in settings |
| `ProjectStudioPanel.tsx` | `src/components/` | Right panel tab for project settings |
| `CharacterPhotoUpload.tsx` | `src/components/` | Photo upload with drag-drop |
| `BrandColorPicker.tsx` | `src/components/` | 4-color palette selector |
| `DescriptionGenerator.tsx` | `src/components/` | AI description from transcription |

### Layout Integration

**Start Screen** (no project open):
- Add "Business Profile" card below New/Open Project buttons
- First-time users see setup prompt
- Returning users see profile summary with "Edit" button

**Header** (project open):
- Add gear icon → opens Business Profile settings
- Keep existing Thumbnail and Export buttons

**Right Panel** (ControlPanelNew):
- Add "Studio" tab alongside existing controls
- Contains: title, tags, description, generate buttons
- Toggle for "Use custom branding"

### Component Wireframes

**Start Screen with Profile:**
```
┌─────────────────────────────────────────┐
│         ClipFast v0.2.0                 │
├─────────────────────────────────────────┤
│                                         │
│   [New Project]    [Open Project]       │
│                                         │
│   ┌─ Business Profile ────────────────┐ │
│   │ 👤 John Doe                       │ │
│   │ 🎨 ■ ■ ■ ■  "Bold, tech-focused"  │ │
│   │              [Edit Profile]       │ │
│   └───────────────────────────────────┘ │
│                                         │
│   -- or if no profile --                │
│                                         │
│   ┌─ Set Up Your Brand ───────────────┐ │
│   │ Add your photo and brand colors   │ │
│   │ to auto-apply to all projects     │ │
│   │         [Setup Profile]           │ │
│   └───────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

**Business Profile Setup Modal:**
```
┌─ Business Profile ──────────────────────────────────┐
│                                                     │
│  Profile Name: [My YouTube Channel    ]             │
│  Creator Name: [John Doe              ]             │
│                                                     │
│  ── Character Photos ──────────────────────────     │
│  ┌──────┐ ┌──────┐ ┌──────┐                        │
│  │ 👤   │ │ 👤   │ │  +   │                        │
│  │ Me   │ │Guest │ │ Add  │                        │
│  └──────┘ └──────┘ └──────┘                        │
│                                                     │
│  ── Brand Colors ──────────────────────────────     │
│  Primary:    [■ #6366f1]  Secondary: [■ #8b5cf6]   │
│  Accent:     [■ #22c55e]  Background:[■ #0f172a]   │
│                                                     │
│  ── Style Direction ───────────────────────────     │
│  [Bold, energetic, tech-focused. High contrast    ] │
│  [thumbnails with expressive faces.               ] │
│                                                     │
│  Thumbnail Style: [Dramatic ▼]                      │
│                                                     │
│  ── Social Handles (optional) ─────────────────     │
│  YouTube:   [@channel        ]                      │
│  Twitter:   [@handle         ]                      │
│                                                     │
│                        [Cancel]  [Save Profile]     │
└─────────────────────────────────────────────────────┘
```

**Project Studio Panel (right sidebar tab):**
```
┌─ Studio ────────────────────────┐
│                                 │
│  Title                          │
│  [How I Built This App in...  ] │
│                                 │
│  Tags                           │
│  [coding] [tutorial] [react] [+]│
│                                 │
│  Description                    │
│  [In this video I show you... ] │
│  [                            ] │
│  [Generate from transcript ▼ ]  │
│                                 │
│  ── Thumbnail ─────────────     │
│  [AI Generate]  [Manual Edit]   │
│                                 │
│  ── Branding ──────────────     │
│  ☐ Use custom branding          │
│  (Using: My YouTube Channel)    │
│                                 │
└─────────────────────────────────┘
```

---

## AI Integration

### Thumbnail Generation (Nano Banana Pro)

Placeholder implementation - wire up actual API later.

```typescript
// src/lib/nanoBanana.ts

export interface ThumbnailGenerationRequest {
  title: string
  contentSummary: string          // From transcription
  characterPhotos: string[]       // Base64 images
  brandColors: {
    primary: string
    secondary: string
    accent: string
    background: string
  }
  styleDirection: string
  style: 'dramatic' | 'clean' | 'colorful' | 'minimal'
}

export interface ThumbnailGenerationResult {
  imageData: string               // Base64 result
  prompt: string                  // What was sent
}

// Placeholder - replace with actual API call
export async function generateThumbnail(
  request: ThumbnailGenerationRequest,
  apiKey: string
): Promise<ThumbnailGenerationResult> {
  // TODO: Implement actual Nano Banana Pro API call
  console.log('[NanoBanana] Would generate with:', {
    title: request.title,
    style: request.style,
    hasCharacters: request.characterPhotos.length > 0,
  })

  throw new Error('Nano Banana Pro integration not yet implemented. Configure API key and endpoint.')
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

export function isNanoBananaConfigured(): boolean {
  return !!localStorage.getItem('nanobananapro_api_key')
}

export function initNanoBanana(apiKey: string): void {
  localStorage.setItem('nanobananapro_api_key', apiKey)
}
```

### Description Generation (Gemini)

Uses existing Gemini integration.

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
  short: string                   // 1-2 sentences for social
  medium: string                  // YouTube description
  full: string                    // Detailed with timestamps
  suggestedTags: string[]
}

export async function generateDescription(
  request: DescriptionRequest
): Promise<GeneratedDescription> {
  if (!isGeminiInitialized()) {
    throw new Error('Gemini API key required for description generation')
  }

  const prompt = buildDescriptionPrompt(request)

  // TODO: Call Gemini API with prompt
  // Parse structured response into GeneratedDescription

  throw new Error('Not yet implemented')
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
```

---

## Store Changes

### New Store: Business Profile

```typescript
// src/stores/profileStore.ts

import { create } from 'zustand'
import type { BusinessProfile } from '../types'

interface ProfileState {
  profile: BusinessProfile | null
  isLoaded: boolean

  loadProfile: () => void
  saveProfile: (profile: BusinessProfile) => void
  clearProfile: () => void
}

const STORAGE_KEY = 'clipfast_business_profile'

export const useProfileStore = create<ProfileState>((set) => ({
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

  clearProfile: () => {
    localStorage.removeItem(STORAGE_KEY)
    set({ profile: null })
  },
}))
```

### Editor Store Additions

```typescript
// Add to editorStore.ts

// New state
studioSettings: ProjectStudioSettings | null

// New actions
setStudioSettings: (settings: Partial<ProjectStudioSettings>) => void
setProjectTitle: (title: string) => void
setProjectDescription: (description: string) => void
addProjectTag: (tag: string) => void
removeProjectTag: (tag: string) => void
addGeneratedThumbnail: (thumbnail: GeneratedThumbnail) => void
setUseCustomProfile: (useCustom: boolean) => void
```

---

## Implementation Order

1. **Types** - Add all new interfaces to `types/index.ts`
2. **Profile Store** - Create `profileStore.ts`
3. **Business Profile UI** - Setup modal + start screen integration
4. **Editor Store** - Add studio settings state/actions
5. **Project Studio Panel** - Right panel tab
6. **Character Photo Upload** - Drag-drop component
7. **Brand Color Picker** - Color selection component
8. **AI Placeholders** - `nanoBanana.ts` and `descriptionGenerator.ts`
9. **Enhanced Thumbnail Generator** - Add AI generation tab
10. **Description Generator UI** - Button + modal

---

## File Changes Summary

### New Files
- `src/stores/profileStore.ts`
- `src/components/BusinessProfileSetup.tsx`
- `src/components/BusinessProfilePanel.tsx`
- `src/components/ProjectStudioPanel.tsx`
- `src/components/CharacterPhotoUpload.tsx`
- `src/components/BrandColorPicker.tsx`
- `src/components/DescriptionGenerator.tsx`
- `src/lib/nanoBanana.ts`
- `src/lib/descriptionGenerator.ts`
- `src/lib/studio.ts`

### Modified Files
- `src/types/index.ts` - Add new interfaces
- `src/stores/editorStore.ts` - Add studio settings
- `src/App.tsx` - Profile loading, start screen changes
- `src/components/ControlPanelNew.tsx` - Add Studio tab
- `src/components/ThumbnailGenerator.tsx` - Add AI generation tab

---

## API Keys Required

| Service | Storage Key | Purpose |
|---------|-------------|---------|
| Gemini | `gemini_api_key` | Frame analysis, description generation |
| Nano Banana Pro | `nanobananapro_api_key` | AI thumbnail generation |

Both entered via UI settings, stored in localStorage.
