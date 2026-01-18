import { useState, useRef, useCallback, useEffect } from 'react'
import { useEditorStore } from '../stores/editorStore'
import type { SequenceClip, TransitionType } from '../types'
import {
  Layers,
  X,
  Trash2,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Scissors,
} from 'lucide-react'

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 10)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms}`
}

interface TransitionPickerProps {
  clipId: string
  currentTransition?: { type: TransitionType; duration: number }
  position: { x: number; y: number }
  onClose: () => void
}

function TransitionPicker({ clipId, currentTransition, position, onClose }: TransitionPickerProps) {
  const { setClipTransition } = useEditorStore()
  const [duration, setDuration] = useState(currentTransition?.duration || 0.5)
  const pickerRef = useRef<HTMLDivElement>(null)

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  const transitions: { type: TransitionType; label: string }[] = [
    { type: 'fade', label: 'Fade' },
    { type: 'fadeblack', label: 'Fade Black' },
    { type: 'fadewhite', label: 'Fade White' },
    { type: 'dissolve', label: 'Dissolve' },
    { type: 'wipeleft', label: 'Wipe Left' },
    { type: 'wiperight', label: 'Wipe Right' },
    { type: 'slideleft', label: 'Slide Left' },
    { type: 'slideright', label: 'Slide Right' },
  ]

  const handleSelect = (type: TransitionType) => {
    setClipTransition(clipId, { type, duration })
    onClose()
  }

  const handleRemove = () => {
    setClipTransition(clipId, undefined)
    onClose()
  }

  return (
    <div
      ref={pickerRef}
      className="fixed z-50 bg-elevated border border-default rounded-lg shadow-xl p-3 min-w-52"
      style={{ left: position.x, top: position.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-subtle">
        <span className="text-sm font-medium">Add Transition</span>
        <button onClick={onClose} className="btn btn-ghost btn-icon p-1 -mr-1">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 mb-3">
        {transitions.map((t) => (
          <button
            key={t.type}
            onClick={() => handleSelect(t.type)}
            className={`px-3 py-2 text-xs rounded-md transition-colors text-left ${
              currentTransition?.type === t.type
                ? 'bg-accent text-white'
                : 'bg-base hover:bg-hover text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-2 pt-2 border-t border-subtle">
        <div className="flex items-center justify-between text-xs">
          <span className="text-secondary">Duration</span>
          <span className="font-medium">{duration.toFixed(1)}s</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="2"
          step="0.1"
          value={duration}
          onChange={(e) => setDuration(parseFloat(e.target.value))}
          className="slider w-full"
        />
      </div>

      {currentTransition && (
        <button
          onClick={handleRemove}
          className="btn btn-danger w-full mt-3 text-xs py-1.5"
        >
          <Trash2 className="w-3 h-3" />
          Remove Transition
        </button>
      )}
    </div>
  )
}

// Timeline constants
const TRACK_HEIGHT = 72
const RULER_HEIGHT = 32

export function SequenceTimeline() {
  const [draggedClipId, setDraggedClipId] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [transitionPicker, setTransitionPicker] = useState<{
    clipId: string
    position: { x: number; y: number }
  } | null>(null)
  const [zoom, setZoom] = useState(1)
  const containerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)

  const {
    sequence,
    selectedClipId,
    currentTime,
    getAssetById,
    getSequenceDuration,
    setSelectedClip,
    setCurrentTime,
    moveClip,
    removeClipFromSequence,
    splitClipAtTime,
  } = useEditorStore()

  const totalDuration = getSequenceDuration()

  // Calculate pixels per second based on zoom
  // At zoom 1, show ~60 seconds in typical viewport width
  const basePixelsPerSecond = 15
  const pixelsPerSecond = basePixelsPerSecond * zoom

  // Minimum width ensures timeline is scrollable even with short content
  const minTimelineWidth = 800
  const calculatedWidth = Math.max(totalDuration * pixelsPerSecond + 200, minTimelineWidth)

  // Calculate clip positions - truly continuous
  const getClipPositions = useCallback(() => {
    const positions: { clip: SequenceClip; left: number; width: number; startTime: number }[] = []
    let currentLeft = 0
    let currentStartTime = 0

    for (const clip of sequence) {
      const duration = clip.outPoint - clip.inPoint
      const width = duration * pixelsPerSecond
      positions.push({
        clip,
        left: currentLeft,
        width: Math.max(width, 30), // Minimum visible width
        startTime: currentStartTime,
      })
      currentLeft += width
      currentStartTime += duration
    }

    return positions
  }, [sequence, pixelsPerSecond])

  const clipPositions = getClipPositions()

  // Generate time ruler marks
  const getRulerMarks = useCallback(() => {
    const marks: { time: number; x: number; major: boolean }[] = []

    // Determine interval based on zoom level
    let interval: number
    if (zoom >= 2) interval = 5
    else if (zoom >= 1) interval = 10
    else if (zoom >= 0.5) interval = 30
    else interval = 60

    const maxTime = Math.max(totalDuration + 30, 60)

    for (let t = 0; t <= maxTime; t += interval / 2) {
      marks.push({
        time: t,
        x: t * pixelsPerSecond,
        major: t % interval === 0,
      })
    }

    return marks
  }, [totalDuration, zoom, pixelsPerSecond])

  // Handle timeline click to seek
  const handleTimelineClick = (e: React.MouseEvent) => {
    if (!trackRef.current) return
    const rect = trackRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left + (containerRef.current?.scrollLeft || 0)
    const time = Math.max(0, Math.min(totalDuration, x / pixelsPerSecond))
    setCurrentTime(time)
  }

  // Drag handlers for reordering
  const handleDragStart = (e: React.DragEvent, clipId: string) => {
    setDraggedClipId(clipId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', clipId)
  }

  const handleDragOver = useCallback(
    (e: React.DragEvent, index: number) => {
      e.preventDefault()
      if (draggedClipId) {
        setDropIndex(index)
      }
    },
    [draggedClipId]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent, index: number) => {
      e.preventDefault()
      if (draggedClipId) {
        moveClip(draggedClipId, index)
      }
      setDraggedClipId(null)
      setDropIndex(null)
    },
    [draggedClipId, moveClip]
  )

  const handleDragEnd = () => {
    setDraggedClipId(null)
    setDropIndex(null)
  }

  const handleDeleteClip = (clipId: string) => {
    removeClipFromSequence(clipId)
  }

  const handleTransitionClick = (e: React.MouseEvent, clipId: string) => {
    e.stopPropagation()
    const rect = (e.target as HTMLElement).getBoundingClientRect()
    setTransitionPicker({
      clipId,
      position: { x: rect.left - 100, y: rect.bottom + 8 },
    })
  }

  // Split clip at current playhead position
  const handleSplitAtPlayhead = () => {
    // Find which clip the playhead is in
    let accumulatedTime = 0
    for (const clip of sequence) {
      const clipDuration = clip.outPoint - clip.inPoint
      if (currentTime >= accumulatedTime && currentTime < accumulatedTime + clipDuration) {
        const splitTimeInClip = currentTime - accumulatedTime
        if (splitTimeInClip > 0.1 && splitTimeInClip < clipDuration - 0.1) {
          splitClipAtTime(clip.id, splitTimeInClip)
        }
        return
      }
      accumulatedTime += clipDuration
    }
  }

  // Playhead position
  const playheadX = currentTime * pixelsPerSecond

  // Zoom handlers
  const handleZoomIn = () => setZoom(Math.min(4, zoom + 0.25))
  const handleZoomOut = () => setZoom(Math.max(0.25, zoom - 0.25))

  if (sequence.length === 0) {
    return (
      <div className="bg-surface">
        <div className="px-4 py-2.5 flex items-center justify-between border-b border-subtle">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-muted" />
            <span className="text-sm font-medium">Timeline</span>
          </div>
          <span className="text-xs text-muted">No clips</span>
        </div>
        <div className="h-28 flex items-center justify-center text-muted text-sm border-t border-subtle bg-base">
          <p>Double-click media in the library to add to timeline</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-surface" onClick={() => setTransitionPicker(null)}>
      {/* Header with controls */}
      <div className="px-4 py-2 flex items-center justify-between border-b border-subtle bg-elevated">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-muted" />
            <span className="text-sm font-medium">Timeline</span>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-base rounded-lg p-0.5">
            <button
              onClick={handleZoomOut}
              className="p-1.5 rounded hover:bg-hover transition-colors"
              title="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-secondary w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={handleZoomIn}
              className="p-1.5 rounded hover:bg-hover transition-colors"
              title="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Split at playhead */}
          <button
            onClick={handleSplitAtPlayhead}
            className="btn btn-ghost btn-sm gap-1.5"
            title="Split clip at playhead (Ctrl+K)"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="text-xs">Split</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-secondary">
            <span className="font-medium text-primary">{sequence.length}</span> clips
          </span>
          <span className="timecode text-xs bg-base px-2 py-1 rounded">
            {formatDuration(totalDuration)}
          </span>
        </div>
      </div>

      {/* Timeline area */}
      <div
        ref={containerRef}
        className="overflow-x-auto overflow-y-hidden bg-base"
        style={{ height: RULER_HEIGHT + TRACK_HEIGHT + 16 }}
      >
        <div style={{ width: calculatedWidth, position: 'relative' }}>
          {/* Time ruler */}
          <div
            className="bg-elevated border-b border-subtle relative cursor-pointer"
            style={{ height: RULER_HEIGHT }}
            onClick={handleTimelineClick}
          >
            {getRulerMarks().map(({ time, x, major }) => (
              <div
                key={time}
                className="absolute top-0 flex flex-col items-center"
                style={{ left: x }}
              >
                <div
                  className={`w-px ${major ? 'h-4 bg-border-strong' : 'h-2 bg-border-default'}`}
                />
                {major && (
                  <span className="text-[10px] text-muted mt-1 font-mono">
                    {formatTime(time)}
                  </span>
                )}
              </div>
            ))}

            {/* Playhead indicator on ruler */}
            <div
              className="absolute top-0 w-3 h-3"
              style={{
                left: playheadX - 6,
                borderLeft: '6px solid transparent',
                borderRight: '6px solid transparent',
                borderTop: '6px solid #fff',
              }}
            />
          </div>

          {/* Track area */}
          <div
            ref={trackRef}
            className="relative"
            style={{ height: TRACK_HEIGHT, padding: '4px 0' }}
            onClick={handleTimelineClick}
          >
            {/* Track background with grid lines */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: `repeating-linear-gradient(90deg, var(--border-subtle) 0px, var(--border-subtle) 1px, transparent 1px, transparent ${pixelsPerSecond * 10}px)`,
              }}
            />

            {/* Clips */}
            {clipPositions.map(({ clip, left, width }, index) => {
              const asset = getAssetById(clip.assetId)
              const isSelected = selectedClipId === clip.id
              const isDragging = draggedClipId === clip.id
              const hasTransition = !!clip.transition
              const isLastClip = index === sequence.length - 1

              return (
                <div key={clip.id}>
                  {/* Drop indicator */}
                  {dropIndex === index && (
                    <div
                      className="absolute top-1 bottom-1 w-1 bg-accent rounded-full z-30"
                      style={{ left: left - 2 }}
                    />
                  )}

                  {/* Clip */}
                  <div
                    className={`absolute top-1 bottom-1 rounded overflow-hidden cursor-pointer
                      transition-all duration-150 group
                      ${isSelected
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-base z-20'
                        : 'hover:ring-1 hover:ring-white/30 z-10'
                      }
                      ${isDragging ? 'opacity-50 scale-95' : ''}`}
                    style={{
                      left,
                      width,
                      background: 'var(--bg-elevated)',
                    }}
                    draggable
                    onDragStart={(e) => handleDragStart(e, clip.id)}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDrop={(e) => handleDrop(e, index)}
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedClip(clip.id)
                    }}
                  >
                    {/* Thumbnail background */}
                    {asset?.thumbnail && (
                      <div
                        className="absolute inset-0 opacity-70"
                        style={{
                          backgroundImage: `url(${asset.thumbnail})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      />
                    )}

                    {/* Gradient overlay for text readability */}
                    <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-black/70" />

                    {/* Clip content */}
                    <div className="relative h-full flex flex-col justify-between p-1.5">
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-[11px] font-medium text-white truncate drop-shadow-sm flex-1">
                          {asset?.name || 'Unknown'}
                        </span>

                        {/* Delete button - show on hover */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteClip(clip.id)
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded bg-black/50 hover:bg-danger"
                          title="Delete clip"
                        >
                          <X className="w-3 h-3 text-white" />
                        </button>
                      </div>

                      <div className="flex items-end justify-between">
                        <span className="text-[10px] text-white/80 font-mono drop-shadow-sm">
                          {formatDuration(clip.outPoint - clip.inPoint)}
                        </span>

                        {/* Transition badge */}
                        {hasTransition && (
                          <span className="text-[9px] bg-accent/80 text-white px-1.5 py-0.5 rounded">
                            {clip.transition?.type}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Left resize handle */}
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/0 hover:bg-accent/50 cursor-ew-resize transition-colors" />

                    {/* Right resize handle */}
                    <div className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/0 hover:bg-accent/50 cursor-ew-resize transition-colors" />
                  </div>

                  {/* Transition zone between clips */}
                  {!isLastClip && (
                    <div
                      className={`absolute top-1 bottom-1 w-5 flex items-center justify-center
                        cursor-pointer z-25 transition-all rounded
                        ${hasTransition
                          ? 'bg-accent/40 hover:bg-accent/60'
                          : 'bg-transparent hover:bg-white/10'
                        }`}
                      style={{ left: left + width - 10 }}
                      onClick={(e) => handleTransitionClick(e, clip.id)}
                      title={hasTransition
                        ? `${clip.transition?.type} (${clip.transition?.duration}s) - Click to edit`
                        : 'Add transition'
                      }
                    >
                      {hasTransition ? (
                        <Sparkles className="w-3 h-3 text-white" />
                      ) : (
                        <div className="w-0.5 h-6 bg-border-subtle rounded-full" />
                      )}
                    </div>
                  )}

                  {/* Final drop indicator */}
                  {dropIndex === index + 1 && index === sequence.length - 1 && (
                    <div
                      className="absolute top-1 bottom-1 w-1 bg-accent rounded-full z-30"
                      style={{ left: left + width + 2 }}
                    />
                  )}
                </div>
              )
            })}

            {/* Playhead */}
            <div
              className="absolute top-0 bottom-0 pointer-events-none z-40"
              style={{ left: playheadX }}
            >
              <div className="w-0.5 h-full bg-white shadow-lg" />
            </div>
          </div>
        </div>
      </div>

      {/* Transition picker popup */}
      {transitionPicker && (
        <TransitionPicker
          clipId={transitionPicker.clipId}
          currentTransition={sequence.find((c) => c.id === transitionPicker.clipId)?.transition}
          position={transitionPicker.position}
          onClose={() => setTransitionPicker(null)}
        />
      )}
    </div>
  )
}
