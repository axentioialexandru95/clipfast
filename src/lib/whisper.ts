import type { TranscriptionResult, TranscriptionSegment } from '../types'

let pipeline: any = null
let transcriber: any = null

export async function loadWhisper(
  onProgress?: (progress: number) => void
): Promise<void> {
  if (transcriber) return

  // Dynamic import to avoid loading transformers.js until needed
  const { pipeline: createPipeline } = await import('@xenova/transformers')

  onProgress?.(10)

  transcriber = await createPipeline(
    'automatic-speech-recognition',
    'Xenova/whisper-tiny.en',
    {
      progress_callback: (data: any) => {
        if (data.status === 'progress' && data.progress) {
          onProgress?.(10 + Math.round(data.progress * 0.8))
        }
      },
    }
  )

  onProgress?.(100)
}

export function isWhisperLoaded(): boolean {
  return transcriber !== null
}

export async function transcribe(
  audioData: Float32Array,
  onProgress?: (progress: number) => void
): Promise<TranscriptionResult> {
  if (!transcriber) {
    throw new Error('Whisper not loaded. Call loadWhisper() first.')
  }

  onProgress?.(0)

  const result = await transcriber(audioData, {
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  })

  onProgress?.(100)

  const segments: TranscriptionSegment[] = (result.chunks || []).map(
    (chunk: any) => ({
      start: chunk.timestamp[0] || 0,
      end: chunk.timestamp[1] || chunk.timestamp[0] + 1,
      text: (chunk.text || '').trim(),
    })
  )

  return {
    segments,
    language: 'en',
    fullText: result.text || '',
  }
}

export async function transcribeFromAudioBuffer(
  audioBuffer: AudioBuffer,
  onProgress?: (progress: number) => void
): Promise<TranscriptionResult> {
  // Convert AudioBuffer to Float32Array at 16kHz (Whisper's expected sample rate)
  const targetSampleRate = 16000
  const channelData = audioBuffer.getChannelData(0)

  // Resample if necessary
  let audioData: Float32Array
  if (audioBuffer.sampleRate !== targetSampleRate) {
    audioData = resample(channelData, audioBuffer.sampleRate, targetSampleRate)
  } else {
    audioData = channelData
  }

  return transcribe(audioData, onProgress)
}

function resample(
  data: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  const ratio = fromRate / toRate
  const newLength = Math.round(data.length / ratio)
  const result = new Float32Array(newLength)

  for (let i = 0; i < newLength; i++) {
    const srcIndex = i * ratio
    const srcIndexFloor = Math.floor(srcIndex)
    const srcIndexCeil = Math.min(srcIndexFloor + 1, data.length - 1)
    const t = srcIndex - srcIndexFloor

    // Linear interpolation
    result[i] = data[srcIndexFloor] * (1 - t) + data[srcIndexCeil] * t
  }

  return result
}

// Convert transcription to SRT format
export function toSRT(segments: TranscriptionSegment[]): string {
  return segments
    .map((seg, i) => {
      const startTime = formatSRTTime(seg.start)
      const endTime = formatSRTTime(seg.end)
      return `${i + 1}\n${startTime} --> ${endTime}\n${seg.text}\n`
    })
    .join('\n')
}

// Convert transcription to VTT format
export function toVTT(segments: TranscriptionSegment[]): string {
  const lines = ['WEBVTT\n']

  segments.forEach((seg, i) => {
    const startTime = formatVTTTime(seg.start)
    const endTime = formatVTTTime(seg.end)
    lines.push(`${i + 1}`)
    lines.push(`${startTime} --> ${endTime}`)
    lines.push(seg.text)
    lines.push('')
  })

  return lines.join('\n')
}

function formatSRTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 1000)

  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms, 3)}`
}

function formatVTTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 1000)

  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(ms, 3)}`
}

function pad(num: number, size: number): string {
  return num.toString().padStart(size, '0')
}
