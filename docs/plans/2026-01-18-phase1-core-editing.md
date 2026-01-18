# Phase 1: Core Editing

**Goal**: Make ClipFast a functional video editor with solid fundamentals.

**Status**: ✅ COMPLETE (except Multi-track - deferred)

---

## 1. Working Export Pipeline ✅

**Status**: COMPLETE

**Current state**: ExportModalNew.tsx shows UI but doesn't encode.

**Implementation**:
```
User clicks Export →
  For each clip:
    1. Write source video to FFmpeg
    2. Cut to in/out points → temp_clip_N.mp4
  Apply transitions between clips:
    3. xfade filter between adjacent clips
  Concatenate all:
    4. Concat with audio crossfade
  Download:
    5. Read final.mp4 from FFmpeg → Blob → download
```

**Files to modify**:
- `src/lib/export.ts` - Implement `exportSequence()`
- `src/components/ExportModalNew.tsx` - Wire up actual export

**Acceptance**: Can export a 3-clip sequence with fade transitions.

---

## 2. Clip Trimming (In/Out Handles) ✅

**Status**: COMPLETE

**Current state**: Resize handles visible but non-functional.

**Implementation**:
- Track drag state: `trimming: { clipId, edge: 'left' | 'right', startX }`
- On drag: calculate new in/out based on pixel delta
- Constrain: inPoint >= 0, outPoint <= asset.duration, min clip length 0.1s
- Update store: `setClipInOut(clipId, newIn, newOut)`
- Waveform auto-updates (already slices by in/out)

**Files to modify**:
- `src/components/SequenceTimeline.tsx` - Add trim drag handlers

**Acceptance**: Can drag clip edges to trim, waveform updates.

---

## 3. Multi-Track Timeline ⏳

**Status**: DEFERRED (Track type added, full implementation pending)

**Current state**: Single track, clips in sequence.

**Implementation**:
```typescript
interface Track {
  id: string
  type: 'video' | 'audio' | 'text'
  clips: SequenceClip[]
  muted?: boolean
  locked?: boolean
}

// Store changes
tracks: Track[]
activeTrackId: string
```

**UI changes**:
- Render multiple track rows
- Track headers with mute/lock icons
- Drag clips between tracks
- Video tracks stack (compositing)
- Audio tracks mix

**Files to modify**:
- `src/types/index.ts` - Add Track type
- `src/stores/editorStore.ts` - Track management
- `src/components/SequenceTimeline.tsx` - Multi-track rendering

**Acceptance**: Can have 2 video tracks + 1 audio track, clips on any track.

---

## 4. Snapping ✅

**Status**: COMPLETE

**Current state**: No snap behavior.

**Implementation**:
- Snap threshold: 10px
- Snap targets: playhead, clip edges, track start
- On clip drag/trim: check proximity to targets
- If within threshold: snap to target, show indicator line
- Hold Shift to disable snapping

**Files to modify**:
- `src/components/SequenceTimeline.tsx` - Snap logic in drag handlers

**Acceptance**: Clips snap to playhead and other clip edges.

---

## 5. Undo/Redo ✅

**Status**: COMPLETE

**Current state**: No history.

**Implementation**:
```typescript
// In store
history: EditorState[]
historyIndex: number
maxHistory: 50

// Actions
pushHistory() - called before any mutation
undo() - restore history[historyIndex - 1]
redo() - restore history[historyIndex + 1]
```

**Keyboard**: Ctrl+Z = undo, Ctrl+Shift+Z = redo

**Files to modify**:
- `src/stores/editorStore.ts` - History management
- `src/components/App.tsx` - Keyboard listener

**Acceptance**: Can undo/redo clip additions, deletions, moves, trims.

---

## 6. Keyboard Shortcuts ✅

**Status**: COMPLETE

| Key | Action |
|-----|--------|
| Space | Play/Pause |
| K | Split at playhead |
| Delete/Backspace | Delete selected clip |
| Ctrl+Z | Undo |
| Ctrl+Shift+Z | Redo |
| Ctrl+C | Copy clip |
| Ctrl+V | Paste clip |
| ← → | Nudge playhead 1 frame |
| Shift+← → | Nudge playhead 1 second |
| Home | Go to start |
| End | Go to end |
| [ ] | Set in/out point |

**Files to modify**:
- `src/components/App.tsx` - Global keyboard handler
- `src/hooks/useKeyboardShortcuts.ts` - New hook

**Acceptance**: All shortcuts work, shown in UI tooltips.

---

## Implementation Order

1. **Export** (unblocks actual usage)
2. **Clip trimming** (basic editing)
3. **Keyboard shortcuts** (productivity)
4. **Undo/Redo** (safety net)
5. **Snapping** (polish)
6. **Multi-track** (advanced, most complex)

---

## Estimated Scope

~2-3 sessions of focused work for full Phase 1.
