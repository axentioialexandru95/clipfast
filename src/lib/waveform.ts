import WaveSurfer from 'wavesurfer.js'

const SAMPLES_PER_SECOND = 50 // ~50 peaks per second of audio

/**
 * Generate waveform peaks from an audio blob.
 * Creates a temporary hidden wavesurfer instance to decode and extract peaks.
 */
export async function generateWaveformPeaks(audioBlob: Blob): Promise<number[]> {
  return new Promise((resolve, reject) => {
    // Create temporary hidden container
    const container = document.createElement('div')
    container.style.display = 'none'
    document.body.appendChild(container)

    const wavesurfer = WaveSurfer.create({
      container,
      waveColor: 'transparent',
      height: 1,
      normalize: true,
    })

    wavesurfer.on('decode', () => {
      try {
        const duration = wavesurfer.getDuration()
        const maxLength = Math.ceil(duration * SAMPLES_PER_SECOND)

        // Export peaks - returns array of channel arrays
        const peaksData = wavesurfer.exportPeaks({
          channels: 1,
          maxLength,
          precision: 10000,
        })

        // Get first channel, flatten to single array
        const peaks = peaksData[0] || []

        // Cleanup
        wavesurfer.destroy()
        container.remove()

        resolve(peaks)
      } catch (error) {
        wavesurfer.destroy()
        container.remove()
        reject(error)
      }
    })

    wavesurfer.on('error', (error) => {
      wavesurfer.destroy()
      container.remove()
      reject(error)
    })

    // Load the audio blob
    wavesurfer.loadBlob(audioBlob)
  })
}

/**
 * Slice peaks array for a clip's in/out points.
 * Returns the portion of peaks that should be displayed for a trimmed clip.
 */
export function slicePeaksForClip(
  peaks: number[],
  totalDuration: number,
  inPoint: number,
  outPoint: number
): number[] {
  if (peaks.length === 0 || totalDuration === 0) return []

  const peaksPerSecond = peaks.length / totalDuration
  const startIndex = Math.floor(inPoint * peaksPerSecond)
  const endIndex = Math.ceil(outPoint * peaksPerSecond)

  return peaks.slice(startIndex, endIndex)
}
