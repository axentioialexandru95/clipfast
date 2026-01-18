import { useRef, useEffect } from 'react'
import { useEditorStore } from '../stores/editorStore'

export function VideoPreview() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const {
    videoUrl,
    currentTime,
    isPlaying,
    setCurrentTime,
    setIsPlaying,
    setVideoInfo,
  } = useEditorStore()

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime)
    }

    const handleLoadedMetadata = () => {
      setVideoInfo({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        fps: 30,
        codec: 'unknown',
      })
    }

    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)
    const handleEnded = () => setIsPlaying(false)

    video.addEventListener('timeupdate', handleTimeUpdate)
    video.addEventListener('loadedmetadata', handleLoadedMetadata)
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('ended', handleEnded)

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('ended', handleEnded)
    }
  }, [setCurrentTime, setVideoInfo, setIsPlaying])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (isPlaying && video.paused) {
      video.play()
    } else if (!isPlaying && !video.paused) {
      video.pause()
    }
  }, [isPlaying])

  const handleSeek = (time: number) => {
    const video = videoRef.current
    if (video) {
      video.currentTime = time
    }
  }

  const togglePlayPause = () => {
    setIsPlaying(!isPlaying)
  }

  if (!videoUrl) {
    return (
      <div className="aspect-video bg-gray-900 rounded-lg flex items-center justify-center">
        <p className="text-gray-500">No video loaded</p>
      </div>
    )
  }

  return (
    <div className="relative">
      <video
        ref={videoRef}
        src={videoUrl}
        className="w-full aspect-video bg-black rounded-lg"
        onClick={togglePlayPause}
      />
      <div className="absolute bottom-4 left-4 right-4 flex items-center gap-4">
        <button
          onClick={togglePlayPause}
          className="p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors"
        >
          {isPlaying ? (
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <span className="text-sm font-mono bg-black/50 px-2 py-1 rounded">
          {formatTime(currentTime)}
        </span>
      </div>
    </div>
  )
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

export { formatTime }
