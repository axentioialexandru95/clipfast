# ClipFast Multi-File Project Design

## Overview

Extend ClipFast from single-video editing to multi-file project management with sequential clip arrangement, transitions between clips, and local folder-based project storage.

## Data Model

```typescript
// A source file in the media library
interface MediaAsset {
  id: string
  relativePath: string        // e.g., "media/clip1.mp4"
  handle?: FileSystemFileHandle
  url: string                 // Object URL for playback
  name: string
  duration: number
  width: number
  height: number
  thumbnail?: string          // Base64 preview frame
  silentSections?: SilentSection[]  // Per-asset silence data
}

// A clip placed in the sequence (references an asset)
interface SequenceClip {
  id: string
  assetId: string             // Which media asset this uses
  inPoint: number             // Start time in source (0 = beginning)
  outPoint: number            // End time in source
  transition?: {              // Transition TO the next clip
    type: TransitionType
    duration: number
  }
}

// The project state
interface Project {
  id: string
  name: string
  version: string
  assets: MediaAsset[]
  sequence: SequenceClip[]    // Ordered array = timeline order
  transcription?: TranscriptionResult
  createdAt: string
  modifiedAt: string
}
```

## File System Structure

Projects are stored in user-selected folders using the File System Access API (Chromium browsers only).

```
~/Videos/MyProject/
├── project.clipfast          # JSON project file
└── media/                    # Source videos
    ├── clip1.mp4
    ├── clip2.mp4
    └── clip3.mp4
```

### Project File Format

```json
{
  "id": "uuid",
  "name": "My Project",
  "version": "1.0",
  "assets": [
    {
      "id": "asset-1",
      "relativePath": "media/clip1.mp4",
      "name": "clip1.mp4",
      "duration": 102.5,
      "width": 1920,
      "height": 1080
    }
  ],
  "sequence": [
    {
      "id": "clip-1",
      "assetId": "asset-1",
      "inPoint": 0,
      "outPoint": 102.5,
      "transition": { "type": "fade", "duration": 0.5 }
    }
  ],
  "createdAt": "2025-01-18T10:00:00Z",
  "modifiedAt": "2025-01-18T12:30:00Z"
}
```

## UI Design: Brutalist

### Design Principles

- Raw, functional, utilitarian
- No polish, no pretense - exposed structure
- Heavy borders, hard edges, stark contrast
- Dense information display
- Monospace typography throughout
- No rounded corners, no shadows, no gradients

### Color Palette

```css
:root {
  --black: #000000;
  --white: #ffffff;
  --gray: #888888;
  --dark-gray: #333333;
  --red: #ff3333;           /* Silence, destructive */
  --green: #33ff66;         /* Active, success */
  --yellow: #ffff00;        /* Selected, warnings */
  --cyan: #00ffff;          /* Transitions, accents */
}
```

### Typography

- Font: `"Space Mono", "JetBrains Mono", monospace`
- Headers: ALL CAPS, bold
- Body: Regular weight
- Timecodes: Tabular figures

### Layout

```
╔════════════════════════════════════════════════════════════════════╗
║ CLIPFAST [v0.2]              [NEW] [OPEN] [SAVE] [EXPORT]         ║
╠════════════════╦═══════════════════════════════════════════════════╣
║ MEDIA LIBRARY  ║ PREVIEW                                          ║
║ ────────────── ║ ┌─────────────────────────────────────────────┐  ║
║ [+ IMPORT]     ║ │                                             │  ║
║                ║ │              VIDEO CONTENT                  │  ║
║ ┌────────────┐ ║ │                                             │  ║
║ │ CLIP_01    │ ║ └─────────────────────────────────────────────┘  ║
║ │ 00:01:42   │ ║ [PLAY] [STOP] [<<] [>>]     00:00:32 / 00:05:17 ║
║ └────────────┘ ╠═══════════════════════════════════════════════════╣
║ ┌────────────┐ ║ SEQUENCE                                         ║
║ │ CLIP_02    │ ║ ┌──────┬──┬──────┬──┬──────┐                    ║
║ │ 00:00:58   │ ║ │ 01   │XX│ 02   │  │ 03   │                    ║
║ └────────────┘ ║ └──────┴──┴──────┴──┴──────┘                    ║
╠════════════════╩═══════════════════════════════════════════════════╣
║ CONTROLS: [DETECT SILENCE] [AUTO-CUT] [TRANSCRIBE]                ║
╚════════════════════════════════════════════════════════════════════╝
```

### Component Specifications

#### Header Bar
- Fixed height: 48px
- Border-bottom: 2px solid white
- Logo: Bold, left-aligned
- Actions: Text buttons, right-aligned
- Hover: Invert colors (white bg, black text)

#### Media Library (Left Panel)
- Width: 240px fixed
- Border-right: 2px solid white
- Section header: ALL CAPS, border-bottom
- Import button: Full width, inverted on hover
- Asset cards: 2px border, stack vertically
- Asset info: Filename (truncate), duration
- Selected state: Yellow border, yellow text
- Right-click: Context menu (delete, analyze)

#### Preview (Top Right)
- Aspect ratio maintained
- Black letterbox for non-matching ratios
- Transport controls: Text buttons [PLAY] [STOP] etc.
- Timecode display: Monospace, right-aligned
- Trim handles: Visible when clip selected

#### Sequence Timeline (Middle)
- Horizontal scroll for long sequences
- Clips as blocks with 2px borders
- Clip width proportional to duration
- Transition indicators: [XX] between clips
- Drag to reorder (cursor: grab)
- Click junction to edit transition
- Waveform inside clip blocks (optional)
- Silence overlay: Red semi-transparent

#### Controls Panel (Bottom)
- Single row, dense
- Button groups separated by |
- Sliders: Custom brutalist style (no browser default)
- Labels inline with controls

### Interaction States

| State | Style |
|-------|-------|
| Default | White border, white text on black |
| Hover | Invert (black text on white bg) |
| Selected | Yellow border, yellow text |
| Active/Playing | Green border, green text |
| Error/Silence | Red border, red text |
| Disabled | Gray border, gray text, no hover |

### Animations

- No transitions on colors (instant state changes)
- Minimal: only functional animations
- Drag: Show drop position with solid line
- Loading: Simple text "[LOADING...]"

## Workflows

### New Project
1. Click [NEW]
2. Folder picker opens
3. Select/create folder
4. ClipFast creates project.clipfast + media/
5. Empty project ready for imports

### Open Project
1. Click [OPEN]
2. Select folder with project.clipfast
3. Project loads, media files read from relative paths
4. Missing files: Warning shown, option to re-link

### Import Media
1. Click [+ IMPORT] or drag files to library
2. Option: "COPY TO PROJECT" or "LINK IN PLACE"
3. If copy: File copied to media/ folder
4. Thumbnail generated, asset added to library

### Add to Sequence
1. Drag asset from library to timeline
2. Or: Select asset, click [ADD TO SEQUENCE]
3. Clip added at end (or at drop position)
4. Default: Full clip (in=0, out=duration)

### Trim Clip
1. Click clip in sequence
2. Preview loads that clip
3. Adjust IN/OUT fields or drag trim handles
4. Timeline updates to show trimmed duration

### Add Transition
1. Click junction between clips (shown as [ ])
2. Transition picker opens
3. Select type and duration
4. Junction shows [XX] to indicate transition

### Detect Silence
- Per-clip: Right-click asset → DETECT SILENCE
- Whole sequence: Click [DETECT SILENCE] in controls
- Silent sections shown as red overlay
- [AUTO-CUT] generates cut points at silence boundaries

### Export
1. Click [EXPORT]
2. Options: Format, quality, burn captions
3. Processing: Cut segments → Apply transitions → Concatenate
4. Save dialog for output file

## Technical Notes

### File System Access API
```typescript
// Request folder access
const handle = await window.showDirectoryPicker()

// Save handle for session persistence
// (IndexedDB can store FileSystemDirectoryHandle)

// Read file
const fileHandle = await handle.getFileHandle('project.clipfast')
const file = await fileHandle.getFile()
const content = await file.text()

// Write file
const writable = await fileHandle.createWritable()
await writable.write(content)
await writable.close()
```

### Browser Support
- Chrome 86+
- Edge 86+
- Opera 72+
- Not supported: Firefox, Safari

### Auto-save
- Debounced: 2 seconds after last change
- Writes to project.clipfast
- No explicit save needed for active work

## Implementation Order

1. Brutalist design system (CSS variables, base styles)
2. Refactor store for Project/MediaAsset/SequenceClip
3. File System Access API integration
4. Media Library component
5. Sequence Timeline component
6. Update Preview for clip selection
7. Adapt existing features (silence, transcription, export)
8. Project save/load UI
