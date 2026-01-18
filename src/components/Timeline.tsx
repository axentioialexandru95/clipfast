import { useRef, useEffect, useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { formatTime } from './VideoPreview'

export function Timeline() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  const {
    videoInfo,
    currentTime,
    silentSections,
    cutPoints,
    setCurrentTime,
    addCutPoint,
    removeCutPoint,
    selectedCutPoint,
    setSelectedCutPoint,
  } = useEditorStore()

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setWidth(containerRef.current.offsetWidth)
      }
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [])

  if (!videoInfo || videoInfo.duration === 0) {
    return (
      <div className="bg-gray-900 rounded-lg p-4 h-32 flex items-center justify-center">
        <p className="text-gray-500">Load a video to see the timeline</p>
      </div>
    )
  }

  const duration = videoInfo.duration
  const timeToPixel = (time: number) => (time / duration) * width
  const pixelToTime = (pixel: number) => (pixel / width) * duration

  const handleTimelineClick = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return

    const x = e.clientX - rect.left
    const time = pixelToTime(x)
    setCurrentTime(time)
  }

  const handleDoubleClick = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return

    const x = e.clientX - rect.left
    const time = pixelToTime(x)
    addCutPoint(time)
  }

  // Generate time markers
  const markers: number[] = []
  const markerInterval = duration > 300 ? 60 : duration > 60 ? 30 : 10
  for (let t = 0; t <= duration; t += markerInterval) {
    markers.push(t)
  }

  return (
    <div className="bg-gray-900 rounded-lg p-4">
      {/* Time ruler */}
      <div className="relative h-6 mb-2 border-b border-gray-700">
        {markers.map((time) => (
          <div
            key={time}
            className="absolute text-xs text-gray-500"
            style={{ left: `${(time / duration) * 100}%` }}
          >
            {formatTime(time)}
          </div>
        ))}
      </div>

      {/* Timeline track */}
      <div
        ref={containerRef}
        className="relative h-20 bg-gray-800 rounded cursor-pointer"
        onClick={handleTimelineClick}
        onDoubleClick={handleDoubleClick}
      >
        {/* Waveform placeholder - gradient for now */}
        <div className="absolute inset-0 bg-gradient-to-r from-green-900/30 via-green-700/30 to-green-900/30 rounded" />

        {/* Silent sections */}
        {silentSections.map((section, i) => (
          <div
            key={i}
            className="absolute top-0 bottom-0 bg-red-500/30 border-l border-r border-red-500/50"
            style={{
              left: `${(section.start / duration) * 100}%`,
              width: `${((section.end - section.start) / duration) * 100}%`,
            }}
            title={`Silence: ${formatTime(section.start)} - ${formatTime(section.end)}`}
          />
        ))}

        {/* Cut points */}
        {cutPoints.map((cp) => (
          <div
            key={cp.id}
            className={`absolute top-0 bottom-0 w-1 cursor-pointer transition-colors ${
              selectedCutPoint === cp.id
                ? 'bg-blue-500'
                : 'bg-yellow-500 hover:bg-yellow-400'
            }`}
            style={{ left: `${(cp.time / duration) * 100}%` }}
            onClick={(e) => {
              e.stopPropagation()
              setSelectedCutPoint(cp.id)
            }}
            onDoubleClick={(e) => {
              e.stopPropagation()
              removeCutPoint(cp.id)
            }}
            title={`Cut at ${formatTime(cp.time)}${cp.transition ? ` (${cp.transition})` : ''} - Double-click to remove`}
          >
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-inherit rounded-full" />
          </div>
        ))}

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none"
          style={{ left: `${(currentTime / duration) * 100}%` }}
        >
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-white" />
        </div>
      </div>

      {/* Info bar */}
      <div className="flex justify-between items-center mt-2 text-sm text-gray-400">
        <span>
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        <span>
          {silentSections.length} silent sections | {cutPoints.length} cuts
        </span>
        <span className="text-xs">Double-click to add cut point</span>
      </div>
    </div>
  )
}
