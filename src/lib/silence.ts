import type { SilentSection, SilenceDetectorOptions } from '../types'

const DEFAULT_OPTIONS: SilenceDetectorOptions = {
  threshold: -40, // dB
  minDuration: 0.5, // seconds
  padding: 0.1, // seconds to keep around speech
}

function calculateRMS(samples: Float32Array): number {
  let sum = 0
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i]
  }
  return Math.sqrt(sum / samples.length)
}

function rmsToDb(rms: number): number {
  // Add small epsilon to avoid log(0)
  return 20 * Math.log10(rms + 1e-10)
}

export async function detectSilence(
  audioBuffer: AudioBuffer,
  options: Partial<SilenceDetectorOptions> = {}
): Promise<SilentSection[]> {
  const opts = { ...DEFAULT_OPTIONS, ...options }
  const channelData = audioBuffer.getChannelData(0) // Use first channel (mono or left)
  const sampleRate = audioBuffer.sampleRate

  // Process in 50ms windows
  const windowSize = Math.floor(sampleRate * 0.05)
  const silentSections: SilentSection[] = []

  let silenceStart: number | null = null

  for (let i = 0; i < channelData.length; i += windowSize) {
    const windowEnd = Math.min(i + windowSize, channelData.length)
    const window = channelData.slice(i, windowEnd)

    const rms = calculateRMS(window)
    const db = rmsToDb(rms)

    const currentTime = i / sampleRate
    const isSilent = db < opts.threshold

    if (isSilent && silenceStart === null) {
      // Start of silence
      silenceStart = currentTime
    } else if (!isSilent && silenceStart !== null) {
      // End of silence
      const duration = currentTime - silenceStart
      if (duration >= opts.minDuration) {
        silentSections.push({
          start: silenceStart,
          end: currentTime,
          duration,
        })
      }
      silenceStart = null
    }
  }

  // Handle silence at end of file
  if (silenceStart !== null) {
    const endTime = channelData.length / sampleRate
    const duration = endTime - silenceStart
    if (duration >= opts.minDuration) {
      silentSections.push({
        start: silenceStart,
        end: endTime,
        duration,
      })
    }
  }

  return silentSections
}

export function getSpeechSections(
  silentSections: SilentSection[],
  totalDuration: number,
  padding: number = 0.1
): { start: number; end: number }[] {
  if (silentSections.length === 0) {
    return [{ start: 0, end: totalDuration }]
  }

  const speechSections: { start: number; end: number }[] = []
  let currentStart = 0

  for (const silence of silentSections) {
    // Add speech section before this silence
    const speechEnd = Math.max(currentStart, silence.start - padding)
    if (speechEnd > currentStart + 0.1) {
      speechSections.push({
        start: currentStart,
        end: speechEnd,
      })
    }
    currentStart = silence.end + padding
  }

  // Add final speech section after last silence
  if (currentStart < totalDuration - 0.1) {
    speechSections.push({
      start: currentStart,
      end: totalDuration,
    })
  }

  return speechSections
}

export async function analyzeAudioFromArrayBuffer(
  arrayBuffer: ArrayBuffer
): Promise<AudioBuffer> {
  const audioContext = new AudioContext()
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
  audioContext.close()
  return audioBuffer
}

// Generate waveform data for visualization
export function generateWaveformData(
  audioBuffer: AudioBuffer,
  numSamples: number = 1000
): number[] {
  const channelData = audioBuffer.getChannelData(0)
  const samplesPerPixel = Math.floor(channelData.length / numSamples)
  const waveform: number[] = []

  for (let i = 0; i < numSamples; i++) {
    const start = i * samplesPerPixel
    const end = start + samplesPerPixel

    let max = 0
    for (let j = start; j < end && j < channelData.length; j++) {
      const abs = Math.abs(channelData[j])
      if (abs > max) max = abs
    }

    waveform.push(max)
  }

  return waveform
}
