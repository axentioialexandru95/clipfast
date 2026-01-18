import { useRef, useEffect, useState, useCallback } from 'react'
import { useEditorStore } from '../stores/editorStore'
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Film,
  Layers,
  FileVideo,
} from 'lucide-react'

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 100)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`
}

interface ClipPlaybackInfo {
  clip: {
    id: string
    assetId: string
    inPoint: number
    outPoint: number
  }
  clipIndex: number
  startTime: number // When this clip starts in the sequence timeline
  endTime: number   // When this clip ends in the sequence timeline
  videoUrl: string | null
}

export function VideoPreviewNew() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isVideoReady, setIsVideoReady] = useState(false)
  const [videoError, setVideoError] = useState<string | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const lastClipIdRef = useRef<string | null>(null)

  const {
    sequence,
    selectedClipId,
    selectedAssetId,
    currentTime,
    isPlaying,
    previewMode,
    getAssetById,
    getClipById,
    getSequenceDuration,
    setCurrentTime,
    setIsPlaying,
    setPreviewMode,
  } = useEditorStore()

  const sequenceDuration = getSequenceDuration()

  // Build a map of clip playback info for the sequence
  const getClipAtTime = useCallback((time: number): ClipPlaybackInfo | null => {
    let accumulatedTime = 0

    for (let i = 0; i < sequence.length; i++) {
      const clip = sequence[i]
      const clipDuration = clip.outPoint - clip.inPoint
      const clipEndTime = accumulatedTime + clipDuration

      if (time >= accumulatedTime && time < clipEndTime) {
        const asset = getAssetById(clip.assetId)
        return {
          clip,
          clipIndex: i,
          startTime: accumulatedTime,
          endTime: clipEndTime,
          videoUrl: asset?.url || null,
        }
      }

      accumulatedTime = clipEndTime
    }

    // If we're at the very end, return the last clip
    if (sequence.length > 0 && time >= accumulatedTime) {
      const lastClip = sequence[sequence.length - 1]
      const asset = getAssetById(lastClip.assetId)
      const lastClipDuration = lastClip.outPoint - lastClip.inPoint
      return {
        clip: lastClip,
        clipIndex: sequence.length - 1,
        startTime: accumulatedTime - lastClipDuration,
        endTime: accumulatedTime,
        videoUrl: asset?.url || null,
      }
    }

    return null
  }, [sequence, getAssetById])

  // Get current clip info based on playhead position
  const currentClipInfo = previewMode === 'sequence' ? getClipAtTime(currentTime) : null

  // Get the video URL to display
  const getPreviewUrl = (): string | null => {
    if (previewMode === 'clip') {
      // Preview selected asset
      if (selectedAssetId) {
        const asset = getAssetById(selectedAssetId)
        return asset?.url || null
      }
      // Or preview selected clip's asset
      if (selectedClipId) {
        const clip = getClipById(selectedClipId)
        if (clip) {
          const asset = getAssetById(clip.assetId)
          return asset?.url || null
        }
      }
      return null
    }

    // Sequence mode - return the current clip's video
    return currentClipInfo?.videoUrl || null
  }

  const previewUrl = getPreviewUrl()

  // Reset video ready state when URL changes
  useEffect(() => {
    setIsVideoReady(false)
    setVideoError(null)
  }, [previewUrl])

  // Sync video position when clip changes or seeking in sequence mode
  useEffect(() => {
    const video = videoRef.current
    if (!video || !isVideoReady || previewMode !== 'sequence' || !currentClipInfo) return

    // Calculate the position within the current clip's source video
    const timeInClip = currentTime - currentClipInfo.startTime
    const videoTime = currentClipInfo.clip.inPoint + timeInClip

    // Only seek if we've switched clips or if there's a significant difference
    const timeDiff = Math.abs(video.currentTime - videoTime)
    if (lastClipIdRef.current !== currentClipInfo.clip.id || timeDiff > 0.5) {
      video.currentTime = videoTime
      lastClipIdRef.current = currentClipInfo.clip.id
    }
  }, [currentTime, currentClipInfo, isVideoReady, previewMode])

  // Handle playback loop
  useEffect(() => {
    const video = videoRef.current
    if (!video || !isVideoReady) return

    if (isPlaying) {
      video.play().catch(() => setIsPlaying(false))

      // Update timeline position based on video playback
      const updateTime = () => {
        if (!videoRef.current || !isPlaying) return

        if (previewMode === 'sequence' && currentClipInfo) {
          // Calculate sequence time from video time
          const videoTime = videoRef.current.currentTime
          const timeInClip = videoTime - currentClipInfo.clip.inPoint
          const newSequenceTime = currentClipInfo.startTime + timeInClip

          // Check if we've reached the end of this clip
          if (videoTime >= currentClipInfo.clip.outPoint - 0.05) {
            // Move to next clip
            const nextClipIndex = currentClipInfo.clipIndex + 1
            if (nextClipIndex < sequence.length) {
              setCurrentTime(currentClipInfo.endTime)
            } else {
              // End of sequence
              setIsPlaying(false)
              setCurrentTime(sequenceDuration)
            }
          } else {
            setCurrentTime(Math.min(newSequenceTime, sequenceDuration))
          }
        } else {
          // Clip mode - just update from video time
          setCurrentTime(videoRef.current.currentTime)
        }

        animationFrameRef.current = requestAnimationFrame(updateTime)
      }

      animationFrameRef.current = requestAnimationFrame(updateTime)
    } else {
      video.pause()
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
    }
  }, [isPlaying, isVideoReady, previewMode, currentClipInfo, sequence, sequenceDuration, setCurrentTime, setIsPlaying])

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying)
  }

  const handleStop = () => {
    setIsPlaying(false)
    setCurrentTime(0)
    lastClipIdRef.current = null
    if (videoRef.current) {
      if (previewMode === 'sequence' && sequence.length > 0) {
        videoRef.current.currentTime = sequence[0].inPoint
      } else {
        videoRef.current.currentTime = 0
      }
    }
  }

  const handleSeekBack = () => {
    const newTime = Math.max(0, currentTime - 5)
    setCurrentTime(newTime)

    if (previewMode === 'clip' && videoRef.current) {
      videoRef.current.currentTime = newTime
    }
    // Sequence mode will auto-sync via effect
  }

  const handleSeekForward = () => {
    const maxTime = previewMode === 'sequence' ? sequenceDuration : (videoRef.current?.duration || 0)
    const newTime = Math.min(maxTime, currentTime + 5)
    setCurrentTime(newTime)

    if (previewMode === 'clip' && videoRef.current) {
      videoRef.current.currentTime = newTime
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    setCurrentTime(time)

    if (previewMode === 'clip' && videoRef.current) {
      videoRef.current.currentTime = time
    }
  }

  const videoDuration = videoRef.current?.duration || 0
  const displayDuration = previewMode === 'sequence' ? sequenceDuration : videoDuration
  const displayTime = currentTime

  // Get current clip name for display
  const currentClipName = currentClipInfo
    ? getAssetById(currentClipInfo.clip.assetId)?.name
    : null

  return (
    <div className="panel h-full flex flex-col">
      {/* Header */}
      <div className="panel-header">
        <span className="panel-title">Preview</span>
        <div className="flex gap-1">
          <button
            className={`btn btn-sm ${
              previewMode === 'sequence' ? 'btn-primary' : 'btn-ghost'
            }`}
            onClick={() => setPreviewMode('sequence')}
            title="Sequence preview"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="text-xs">Sequence</span>
          </button>
          <button
            className={`btn btn-sm ${
              previewMode === 'clip' ? 'btn-primary' : 'btn-ghost'
            }`}
            onClick={() => setPreviewMode('clip')}
            title="Single clip preview"
          >
            <FileVideo className="w-3.5 h-3.5" />
            <span className="text-xs">Clip</span>
          </button>
        </div>
      </div>

      {/* Video Container */}
      <div className="flex-1 video-container min-h-0 relative">
        {!previewUrl ? (
          <div className="empty-state">
            <Film className="empty-state-icon" />
            <p className="text-sm">
              {sequence.length === 0
                ? 'Add clips to sequence'
                : previewMode === 'clip'
                ? 'Select a clip to preview'
                : 'No video to display'}
            </p>
          </div>
        ) : videoError ? (
          <div className="empty-state">
            <Film className="empty-state-icon" />
            <p className="text-sm text-danger">{videoError}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={previewUrl}
              className="max-w-full max-h-full object-contain"
              playsInline
              preload="auto"
              onCanPlay={() => {
                setIsVideoReady(true)
                setVideoError(null)
              }}
              onLoadedData={() => {
                setIsVideoReady(true)
                setVideoError(null)
              }}
              onError={() => {
                setVideoError('Failed to load video')
                setIsVideoReady(false)
              }}
            />

            {/* Current clip indicator */}
            {previewMode === 'sequence' && currentClipName && (
              <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                {currentClipInfo?.clipIndex !== undefined && (
                  <span className="text-accent mr-1.5">
                    [{currentClipInfo.clipIndex + 1}/{sequence.length}]
                  </span>
                )}
                {currentClipName}
              </div>
            )}
          </>
        )}
      </div>

      {/* Seek bar */}
      <div className="px-4 py-3 bg-elevated border-t border-subtle">
        <div className="flex items-center gap-3">
          <span className="timecode text-xs text-secondary min-w-[70px]">
            {formatTime(displayTime)}
          </span>
          <input
            type="range"
            min="0"
            max={displayDuration || 100}
            step="0.01"
            value={displayTime}
            onChange={handleSeek}
            className="slider flex-1"
            disabled={!previewUrl}
          />
          <span className="timecode text-xs text-muted min-w-[70px] text-right">
            {formatTime(displayDuration)}
          </span>
        </div>
      </div>

      {/* Transport controls */}
      <div className="px-4 py-3 bg-elevated border-t border-subtle flex items-center justify-center gap-2">
        <button
          onClick={handleSeekBack}
          className="btn btn-ghost btn-icon"
          disabled={!previewUrl}
          title="Skip back 5s"
        >
          <SkipBack className="w-4 h-4" />
        </button>
        <button
          onClick={handleStop}
          className="btn btn-ghost btn-icon"
          disabled={!previewUrl}
          title="Stop"
        >
          <Square className="w-4 h-4" />
        </button>
        <button
          onClick={handlePlayPause}
          className={`btn btn-icon ${isPlaying ? 'btn-success' : 'btn-primary'}`}
          disabled={!previewUrl || !isVideoReady}
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </button>
        <button
          onClick={handleSeekForward}
          className="btn btn-ghost btn-icon"
          disabled={!previewUrl}
          title="Skip forward 5s"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
