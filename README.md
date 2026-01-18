# ClipFast

An open-source, browser-based video editor with AI-powered features.

## Features (Planned)

- **Auto Silence Removal** - Automatically detect and cut silent sections
- **AI Transcription** - Generate captions using Whisper (client-side)
- **Quick Transitions** - One-click transitions between clips (fade, slide, dissolve, etc.)
- **100% Client-Side** - All processing happens in your browser, no uploads

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Video Processing**: FFmpeg.wasm (WebAssembly)
- **Transcription**: Whisper (via transformers.js or whisper-web)
- **Audio Analysis**: Web Audio API for silence detection

## Development

```bash
npm install
npm run dev
```

## License

MIT
