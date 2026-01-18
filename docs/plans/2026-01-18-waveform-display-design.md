# Waveform Display Design

**Date**: 2026-01-18
**Status**: Implemented

## Overview

Add audio waveform visualization to timeline clips, replacing video thumbnails with dynamic waveform displays generated using wavesurfer.js.

## Design Decisions

- **Placement**: Waveforms replace thumbnails in timeline clips
- **Rendering**: wavesurfer.js for consistent waveform visualization
- **Timing**: Peaks generated on video import, stored with asset

## Architecture

```
Video import → FFmpeg extracts audio → wavesurfer.js analyzes → peaks[] stored in asset
                                                                          ↓
Timeline render ← wavesurfer.js renders peaks ← clip references asset.waveformPeaks
```

## Implementation

### New Files
- `src/lib/waveform.ts` - Waveform peaks generation and slicing utilities
- `src/components/ClipWaveform.tsx` - React component for rendering waveforms

### Modified Files
- `src/types/index.ts` - Added `waveformPeaks` and `waveformLoading` to MediaAsset
- `src/lib/ffmpeg.ts` - Added `extractAudioToBlob()` function
- `src/components/MediaLibrary.tsx` - Triggers waveform generation on import
- `src/components/SequenceTimeline.tsx` - Renders ClipWaveform instead of thumbnails

### Data Model

```typescript
interface MediaAsset {
  // ... existing fields
  waveformPeaks?: number[]     // Pre-computed peaks (50 samples/sec)
  waveformLoading?: boolean    // True during generation
}
```

## Behavior

1. User imports video
2. Thumbnail generated (existing)
3. If FFmpeg loaded, audio extraction begins in background
4. wavesurfer.js generates peaks from audio blob
5. Asset updated with peaks, timeline re-renders with waveform
6. Clip trimming slices the peaks array for in/out points

## Fallbacks

- If FFmpeg not loaded: thumbnail shown, no waveform
- If audio extraction fails: thumbnail shown, warning logged
- If peaks empty: "No waveform" placeholder shown
