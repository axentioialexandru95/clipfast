import { useEffect, useRef, memo } from 'react'
import WaveSurfer from 'wavesurfer.js'
import { slicePeaksForClip } from '../lib/waveform'

interface ClipWaveformProps {
  peaks: number[]
  width: number
  height: number
  inPoint: number
  outPoint: number
  totalDuration: number
  color?: string
  backgroundColor?: string
}

export const ClipWaveform = memo(function ClipWaveform({
  peaks,
  width,
  height,
  inPoint,
  outPoint,
  totalDuration,
  color = 'rgba(96, 165, 250, 0.7)',
  backgroundColor = 'transparent',
}: ClipWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wavesurferRef = useRef<WaveSurfer | null>(null)

  // Get the slice of peaks for this clip's in/out range
  const clipPeaks = slicePeaksForClip(peaks, totalDuration, inPoint, outPoint)
  const clipDuration = outPoint - inPoint

  useEffect(() => {
    if (!containerRef.current || clipPeaks.length === 0) return

    // Destroy existing instance
    if (wavesurferRef.current) {
      wavesurferRef.current.destroy()
    }

    // Create new wavesurfer with pre-computed peaks
    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: color,
      progressColor: color,
      cursorWidth: 0,
      height: height,
      barWidth: 2,
      barGap: 1,
      barRadius: 1,
      normalize: true,
      interact: false,
      hideScrollbar: true,
      backend: 'WebAudio',
    })

    // Load with pre-computed peaks (no audio URL needed for display-only)
    ws.load('', [clipPeaks], clipDuration)

    wavesurferRef.current = ws

    return () => {
      ws.destroy()
    }
  }, [clipPeaks, clipDuration, height, color])

  // Handle width changes (zoom)
  useEffect(() => {
    if (wavesurferRef.current && containerRef.current) {
      containerRef.current.style.width = `${width}px`
      wavesurferRef.current.setOptions({ width })
    }
  }, [width])

  if (clipPeaks.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-white/40"
        style={{ width, height, backgroundColor }}
      >
        No waveform
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      style={{
        width,
        height,
        backgroundColor,
        overflow: 'hidden',
      }}
    />
  )
})
