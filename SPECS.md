# ClipFast - Video Editor Specifications

## Overview

ClipFast is a browser-based video editor focused on three core features:
1. Auto-silence removal
2. AI-powered transcription/captions
3. Quick transitions between clips

All processing happens client-side using WebAssembly. No server uploads.

---

## Feature 1: Project Setup

### Goal
Initialize a production-ready React project with all dependencies.

### Requirements

- React 18 + TypeScript
- Vite 5 for build tooling
- Tailwind CSS 3.4 for styling
- Zustand for state management

### File Structure

```
src/
├── main.tsx
├── App.tsx
├── index.css
├── components/
│   ├── ui/
│   ├── VideoUploader.tsx
│   ├── VideoPreview.tsx
│   ├── Timeline.tsx
│   ├── TransitionPicker.tsx
│   └── CaptionEditor.tsx
├── lib/
│   ├── ffmpeg.ts
│   ├── silence.ts
│   ├── whisper.ts
│   └── transitions.ts
├── hooks/
│   ├── useFFmpeg.ts
│   ├── useVideoFile.ts
│   └── useTimeline.ts
├── stores/
│   └── editorStore.ts
└── types/
    └── index.ts
```

### Vite Config Requirements

vite.config.ts must include:
- SharedArrayBuffer headers (for FFmpeg.wasm multithreading)
- COOP/COEP headers for cross-origin isolation
- Proper WASM handling

### Key Dependencies

```json
{
  "@ffmpeg/ffmpeg": "^0.12.10",
  "@ffmpeg/util": "^0.12.1",
  "zustand": "^4.5.0",
  "wavesurfer.js": "^7.8.0"
}
```

### Acceptance Criteria
- npm run dev starts dev server
- Tailwind classes work
- Basic app shell renders with placeholder components
- SharedArrayBuffer is available (check in console)

---

## Feature 2: FFmpeg.wasm Integration

### Goal
Wrap FFmpeg.wasm with a clean API for video operations.

### Core Interface

```typescript
interface FFmpegWrapper {
  load(): Promise<void>;
  isLoaded(): boolean;
  writeFile(name: string, data: Uint8Array): Promise<void>;
  readFile(name: string): Promise<Uint8Array>;
  deleteFile(name: string): Promise<void>;
  getVideoInfo(inputFile: string): Promise<VideoInfo>;
  extractAudio(inputFile: string, outputFile: string): Promise<void>;
  cutVideo(input: string, start: number, end: number, output: string): Promise<void>;
  applyTransition(
    clip1: string,
    clip2: string,
    transition: TransitionType,
    duration: number,
    output: string
  ): Promise<void>;
  concatenateWithTransitions(
    clips: ClipWithTransition[],
    output: string,
    onProgress?: (percent: number) => void
  ): Promise<Uint8Array>;
  burnCaptions(input: string, srtFile: string, output: string): Promise<void>;
}

interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
}

type TransitionType =
  | 'fade' | 'fadeblack' | 'fadewhite'
  | 'dissolve' | 'pixelize'
  | 'wipeleft' | 'wiperight' | 'wipeup' | 'wipedown'
  | 'slideleft' | 'slideright' | 'slideup' | 'slidedown'
  | 'circlecrop' | 'circleopen' | 'circleclose'
  | 'radial' | 'smoothleft' | 'smoothright'
  | 'horzopen' | 'horzclose' | 'vertopen' | 'vertclose';
```

### FFmpeg Commands Reference

```
# Get video info
ffprobe -v quiet -print_format json -show_format -show_streams input.mp4

# Extract audio for analysis
ffmpeg -i input.mp4 -vn -acodec pcm_s16le -ar 44100 -ac 1 audio.wav

# Cut video segment
ffmpeg -i input.mp4 -ss 10.5 -to 25.3 -c copy output.mp4

# Apply xfade transition
ffmpeg -i clip1.mp4 -i clip2.mp4 -filter_complex "xfade=transition=fade:duration=0.5:offset=4.5" output.mp4

# Burn captions
ffmpeg -i input.mp4 -vf "subtitles=captions.srt" output.mp4
```

### Acceptance Criteria
- FFmpeg loads successfully in browser
- Can load a video file and get duration/dimensions
- Can cut a video segment
- Can apply xfade transition between two clips
- Progress callback works during export

---

## Feature 3: Silence Detection

### Goal
Analyze audio waveform to find silent sections.

### Core Interface

```typescript
interface SilenceDetectorOptions {
  threshold: number;      // dB level, default -40
  minDuration: number;    // minimum silence duration in seconds, default 0.5
  padding: number;        // padding to keep around speech, default 0.1
}

interface SilentSection {
  start: number;
  end: number;
  duration: number;
}

interface SilenceDetector {
  analyze(audioBuffer: AudioBuffer): Promise<SilentSection[]>;
  analyzeFromVideo(videoFile: File): Promise<SilentSection[]>;
}
```

### Algorithm

1. Extract audio from video using FFmpeg (16kHz mono WAV)
2. Decode with Web Audio API
3. Process in 50ms windows
4. Calculate RMS for each window
5. Convert to dB: 20 * log10(rms)
6. Mark sections below threshold as silent
7. Filter by minimum duration
8. Return array of silent sections

### Acceptance Criteria
- Can analyze audio buffer and return silent sections
- Threshold parameter works (more negative = more sensitive)
- Minimum duration filter works
- Can extract audio from video and analyze
- Returns reasonable results on talking-head video

---

## Feature 4: Whisper Transcription

### Goal
Generate captions using client-side Whisper model.

### Core Interface

```typescript
interface TranscriptionSegment {
  start: number;
  end: number;
  text: string;
}

interface TranscriptionResult {
  segments: TranscriptionSegment[];
  language: string;
  fullText: string;
}

interface WhisperWrapper {
  load(modelSize?: 'tiny' | 'base' | 'small'): Promise<void>;
  isLoaded(): boolean;
  transcribe(
    audioData: Float32Array,
    options?: TranscriptionOptions,
    onProgress?: (percent: number) => void
  ): Promise<TranscriptionResult>;
}
```

### Implementation with transformers.js

```typescript
import { pipeline } from '@xenova/transformers';

const transcriber = await pipeline(
  'automatic-speech-recognition',
  'Xenova/whisper-tiny.en',
  { chunk_length_s: 30, stride_length_s: 5 }
);

const result = await transcriber(audioData, { return_timestamps: true });
```

### SRT Export Format

```
1
00:00:05,000 --> 00:00:08,500
Hello and welcome to the video

2
00:00:09,200 --> 00:00:12,800
Today we're going to talk about
```

### Acceptance Criteria
- Whisper model loads (show progress)
- Can transcribe audio and get timestamped segments
- Can export as SRT format
- Works with video files (extract audio first)
- Progress callback works during transcription

---

## Feature 5: Timeline UI

### Goal
Visual timeline showing video, waveform, silence markers, and edit points.

### Component Props

```typescript
interface TimelineProps {
  videoFile: File | null;
  duration: number;
  currentTime: number;
  silentSections: SilentSection[];
  cutPoints: CutPoint[];
  onSeek: (time: number) => void;
  onCutPointAdd: (time: number) => void;
  onCutPointRemove: (id: string) => void;
  onCutPointMove: (id: string, newTime: number) => void;
}

interface CutPoint {
  id: string;
  time: number;
  transition: TransitionType | null;
  transitionDuration: number;
}
```

### Sub-components
- TimelineRuler - Time markers (00:00, 00:30, 01:00...)
- TimelineWaveform - Audio waveform using wavesurfer.js
- TimelineSilences - Red overlay on silent sections
- TimelineCutMarkers - Draggable cut point markers
- TimelinePlayhead - Current time indicator
- TimelineZoom - Zoom controls

### Acceptance Criteria
- Shows waveform for loaded video
- Silent sections highlighted in red
- Can click to add cut points
- Can drag cut points to adjust
- Playhead syncs with video player
- Zoom in/out works

---

## Feature 6: Transition Picker

### Goal
UI to select and preview transitions for cut points.

### Available Transitions

Fades: fade, fadeblack, fadewhite, dissolve
Wipes: wipeleft, wiperight, wipeup, wipedown
Slides: slideleft, slideright, slideup, slidedown
Shapes: circleopen, circleclose, radial
Other: pixelize, horzopen, horzclose, vertopen, vertclose

### Component Features
- Grid of transition previews (small GIFs)
- Filter by category
- Duration slider (0.1s - 2s)
- "Apply to All" button
- Visual indicator for selected transition

### Acceptance Criteria
- Shows grid of transition previews
- Can filter by category
- Click to select transition
- Duration slider works
- "Apply to All" applies selected transition to all cut points

---

## State Management (Zustand)

```typescript
interface EditorState {
  // Video
  videoFile: File | null;
  videoInfo: VideoInfo | null;
  currentTime: number;
  isPlaying: boolean;

  // Analysis
  silentSections: SilentSection[];
  isAnalyzing: boolean;

  // Editing
  cutPoints: CutPoint[];
  selectedCutPoint: string | null;

  // Transcription
  transcription: TranscriptionResult | null;
  isTranscribing: boolean;

  // Export
  isExporting: boolean;
  exportProgress: number;

  // Actions
  setVideoFile: (file: File) => void;
  addCutPoint: (time: number) => void;
  removeCutPoint: (id: string) => void;
  setTransitionForCutPoint: (id: string, transition: TransitionType, duration: number) => void;
  applyTransitionToAll: (transition: TransitionType, duration: number) => void;
  autoGenerateCutPoints: () => void;
  reset: () => void;
}
```

---

## UI Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  ClipFast                                    [Export] [Settings] │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    Video Preview (16:9)                   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Play  00:01:23 / 00:05:45      [Auto-Cut] [Captions]     │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Timeline with waveform + silence markers + cut points    │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─────────────────────┐  ┌──────────────────────────────────┐  │
│  │ Transition Picker   │  │ Caption Editor                    │  │
│  └─────────────────────┘  └──────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Agent Assignment for Parallel Development

| Agent | Feature | Dependencies | Can Start After |
|-------|---------|--------------|-----------------|
| Polecat 1 | Project Setup | None | Immediately |
| Polecat 2 | FFmpeg Integration | Project Setup | Polecat 1 |
| Polecat 3 | Silence Detection | FFmpeg | Polecat 2 |
| Polecat 4 | Timeline UI | Project Setup | Polecat 1 |
| Polecat 5 | Whisper Transcription | FFmpeg | Polecat 2 |
| Polecat 6 | Transition Picker | Project Setup | Polecat 1 |

### Parallelization Strategy

Phase 1 (Serial):
- Polecat 1: Project Setup

Phase 2 (Parallel after Phase 1):
- Polecat 2: FFmpeg Integration
- Polecat 4: Timeline UI
- Polecat 6: Transition Picker

Phase 3 (Parallel after Phase 2):
- Polecat 3: Silence Detection
- Polecat 5: Whisper Transcription

Phase 4 (Integration):
- Connect all components
- Export pipeline
- Testing
