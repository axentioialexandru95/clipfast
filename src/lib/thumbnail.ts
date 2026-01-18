// YouTube thumbnail dimensions
export const THUMBNAIL_WIDTH = 1280
export const THUMBNAIL_HEIGHT = 720

export interface TextOverlay {
  id: string
  text: string
  x: number // percentage 0-100
  y: number // percentage 0-100
  fontSize: number // in pixels
  fontFamily: string
  fontWeight: 'normal' | 'bold' | 'black'
  color: string
  strokeColor?: string
  strokeWidth?: number
  shadow?: boolean
  rotation?: number
}

export interface ThumbnailConfig {
  frameDataUrl: string
  textOverlays: TextOverlay[]
  effects: {
    brightness: number // 0.5 - 1.5
    contrast: number // 0.5 - 1.5
    saturation: number // 0 - 2
    blur: number // 0 - 10
    vignette: number // 0 - 1
  }
  zoom: number // 1 - 2
  panX: number // -50 to 50 percent
  panY: number // -50 to 50 percent
}

// Extract frames from a video at specified intervals
export async function extractFrames(
  videoUrl: string,
  count: number = 8,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    // Don't set crossOrigin for blob URLs (local files)
    if (!videoUrl.startsWith('blob:')) {
      video.crossOrigin = 'anonymous'
    }
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'

    const frames: string[] = []

    const extractAllFrames = async () => {
      const duration = video.duration

      if (!duration || !isFinite(duration)) {
        reject(new Error('Could not determine video duration'))
        return
      }

      const interval = duration / (count + 1)

      const canvas = document.createElement('canvas')
      canvas.width = THUMBNAIL_WIDTH
      canvas.height = THUMBNAIL_HEIGHT
      const ctx = canvas.getContext('2d')!

      for (let i = 1; i <= count; i++) {
        const time = Math.min(interval * i, duration - 0.1)
        onProgress?.(i, count)

        try {
          await seekToTime(video, time)

          // Calculate scaling to cover the canvas (maintain aspect ratio)
          const videoAspect = video.videoWidth / video.videoHeight
          const canvasAspect = THUMBNAIL_WIDTH / THUMBNAIL_HEIGHT

          let drawWidth, drawHeight, drawX, drawY

          if (videoAspect > canvasAspect) {
            // Video is wider - fit height
            drawHeight = THUMBNAIL_HEIGHT
            drawWidth = drawHeight * videoAspect
            drawX = (THUMBNAIL_WIDTH - drawWidth) / 2
            drawY = 0
          } else {
            // Video is taller - fit width
            drawWidth = THUMBNAIL_WIDTH
            drawHeight = drawWidth / videoAspect
            drawX = 0
            drawY = (THUMBNAIL_HEIGHT - drawHeight) / 2
          }

          ctx.drawImage(video, drawX, drawY, drawWidth, drawHeight)
          frames.push(canvas.toDataURL('image/jpeg', 0.9))
        } catch (e) {
          console.warn(`Failed to extract frame at ${time}s:`, e)
        }
      }

      video.src = ''
      video.load()
      resolve(frames)
    }

    video.onloadedmetadata = () => {
      console.log('[Thumbnail] Video metadata loaded, duration:', video.duration)
      // Wait for video to be ready to play
      if (video.readyState >= 2) {
        extractAllFrames()
      } else {
        video.oncanplay = () => extractAllFrames()
      }
    }

    video.onerror = (e) => {
      console.error('[Thumbnail] Video load error:', e)
      reject(new Error('Failed to load video for frame extraction'))
    }

    console.log('[Thumbnail] Loading video:', videoUrl.substring(0, 50) + '...')
    video.src = videoUrl
    video.load()
  })
}

// Extract a single frame at a specific time
export async function extractFrameAt(
  videoUrl: string,
  time: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.muted = true

    video.onloadedmetadata = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = THUMBNAIL_WIDTH
      canvas.height = THUMBNAIL_HEIGHT
      const ctx = canvas.getContext('2d')!

      try {
        await seekToTime(video, time)

        const videoAspect = video.videoWidth / video.videoHeight
        const canvasAspect = THUMBNAIL_WIDTH / THUMBNAIL_HEIGHT

        let drawWidth, drawHeight, drawX, drawY

        if (videoAspect > canvasAspect) {
          drawHeight = THUMBNAIL_HEIGHT
          drawWidth = drawHeight * videoAspect
          drawX = (THUMBNAIL_WIDTH - drawWidth) / 2
          drawY = 0
        } else {
          drawWidth = THUMBNAIL_WIDTH
          drawHeight = drawWidth / videoAspect
          drawX = 0
          drawY = (THUMBNAIL_HEIGHT - drawHeight) / 2
        }

        ctx.drawImage(video, drawX, drawY, drawWidth, drawHeight)
        video.src = ''
        resolve(canvas.toDataURL('image/jpeg', 0.95))
      } catch (e) {
        reject(e)
      }
    }

    video.onerror = () => reject(new Error('Failed to load video'))
    video.src = videoUrl
  })
}

// Helper to seek video to specific time
function seekToTime(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked)
      resolve()
    }
    video.addEventListener('seeked', onSeeked)
    video.currentTime = Math.min(time, video.duration - 0.1)
  })
}

// Render final thumbnail with all effects and overlays
export function renderThumbnail(config: ThumbnailConfig): string {
  const canvas = document.createElement('canvas')
  canvas.width = THUMBNAIL_WIDTH
  canvas.height = THUMBNAIL_HEIGHT
  const ctx = canvas.getContext('2d')!

  // Load and draw the base image
  const img = new Image()
  img.src = config.frameDataUrl

  // Apply zoom and pan
  const zoom = config.zoom || 1
  const panX = (config.panX || 0) / 100 * THUMBNAIL_WIDTH
  const panY = (config.panY || 0) / 100 * THUMBNAIL_HEIGHT

  const scaledWidth = THUMBNAIL_WIDTH * zoom
  const scaledHeight = THUMBNAIL_HEIGHT * zoom
  const offsetX = (THUMBNAIL_WIDTH - scaledWidth) / 2 + panX
  const offsetY = (THUMBNAIL_HEIGHT - scaledHeight) / 2 + panY

  // Apply filters
  const { brightness, contrast, saturation, blur } = config.effects
  ctx.filter = `
    brightness(${brightness || 1})
    contrast(${contrast || 1})
    saturate(${saturation || 1})
    blur(${blur || 0}px)
  `.trim()

  ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight)

  // Reset filter for overlays
  ctx.filter = 'none'

  // Apply vignette
  if (config.effects.vignette > 0) {
    const gradient = ctx.createRadialGradient(
      THUMBNAIL_WIDTH / 2,
      THUMBNAIL_HEIGHT / 2,
      THUMBNAIL_WIDTH * 0.3,
      THUMBNAIL_WIDTH / 2,
      THUMBNAIL_HEIGHT / 2,
      THUMBNAIL_WIDTH * 0.7
    )
    gradient.addColorStop(0, 'rgba(0,0,0,0)')
    gradient.addColorStop(1, `rgba(0,0,0,${config.effects.vignette})`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT)
  }

  // Draw text overlays
  for (const overlay of config.textOverlays) {
    const x = (overlay.x / 100) * THUMBNAIL_WIDTH
    const y = (overlay.y / 100) * THUMBNAIL_HEIGHT

    ctx.save()
    ctx.translate(x, y)

    if (overlay.rotation) {
      ctx.rotate((overlay.rotation * Math.PI) / 180)
    }

    ctx.font = `${overlay.fontWeight} ${overlay.fontSize}px ${overlay.fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // Shadow
    if (overlay.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.5)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetX = 3
      ctx.shadowOffsetY = 3
    }

    // Stroke
    if (overlay.strokeColor && overlay.strokeWidth) {
      ctx.strokeStyle = overlay.strokeColor
      ctx.lineWidth = overlay.strokeWidth
      ctx.lineJoin = 'round'
      ctx.strokeText(overlay.text, 0, 0)
    }

    // Fill
    ctx.fillStyle = overlay.color
    ctx.fillText(overlay.text, 0, 0)

    ctx.restore()
  }

  return canvas.toDataURL('image/jpeg', 0.95)
}

// Render thumbnail synchronously from loaded image
export function renderThumbnailSync(
  img: HTMLImageElement,
  config: Omit<ThumbnailConfig, 'frameDataUrl'>
): string {
  const canvas = document.createElement('canvas')
  canvas.width = THUMBNAIL_WIDTH
  canvas.height = THUMBNAIL_HEIGHT
  const ctx = canvas.getContext('2d')!

  const zoom = config.zoom || 1
  const panX = (config.panX || 0) / 100 * THUMBNAIL_WIDTH
  const panY = (config.panY || 0) / 100 * THUMBNAIL_HEIGHT

  const scaledWidth = THUMBNAIL_WIDTH * zoom
  const scaledHeight = THUMBNAIL_HEIGHT * zoom
  const offsetX = (THUMBNAIL_WIDTH - scaledWidth) / 2 + panX
  const offsetY = (THUMBNAIL_HEIGHT - scaledHeight) / 2 + panY

  const { brightness, contrast, saturation, blur } = config.effects
  ctx.filter = `
    brightness(${brightness || 1})
    contrast(${contrast || 1})
    saturate(${saturation || 1})
    blur(${blur || 0}px)
  `.trim()

  ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight)
  ctx.filter = 'none'

  if (config.effects.vignette > 0) {
    const gradient = ctx.createRadialGradient(
      THUMBNAIL_WIDTH / 2,
      THUMBNAIL_HEIGHT / 2,
      THUMBNAIL_WIDTH * 0.3,
      THUMBNAIL_WIDTH / 2,
      THUMBNAIL_HEIGHT / 2,
      THUMBNAIL_WIDTH * 0.7
    )
    gradient.addColorStop(0, 'rgba(0,0,0,0)')
    gradient.addColorStop(1, `rgba(0,0,0,${config.effects.vignette})`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT)
  }

  for (const overlay of config.textOverlays) {
    const x = (overlay.x / 100) * THUMBNAIL_WIDTH
    const y = (overlay.y / 100) * THUMBNAIL_HEIGHT

    ctx.save()
    ctx.translate(x, y)

    if (overlay.rotation) {
      ctx.rotate((overlay.rotation * Math.PI) / 180)
    }

    ctx.font = `${overlay.fontWeight} ${overlay.fontSize}px ${overlay.fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (overlay.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.5)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetX = 3
      ctx.shadowOffsetY = 3
    }

    if (overlay.strokeColor && overlay.strokeWidth) {
      ctx.strokeStyle = overlay.strokeColor
      ctx.lineWidth = overlay.strokeWidth
      ctx.lineJoin = 'round'
      ctx.strokeText(overlay.text, 0, 0)
    }

    ctx.fillStyle = overlay.color
    ctx.fillText(overlay.text, 0, 0)

    ctx.restore()
  }

  return canvas.toDataURL('image/jpeg', 0.95)
}

// Download thumbnail as file
export function downloadThumbnail(dataUrl: string, filename: string = 'thumbnail.jpg') {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

// Default fonts that work well for thumbnails
export const THUMBNAIL_FONTS = [
  { name: 'Impact', value: 'Impact, sans-serif' },
  { name: 'Arial Black', value: '"Arial Black", sans-serif' },
  { name: 'Bebas Neue', value: '"Bebas Neue", sans-serif' },
  { name: 'Oswald', value: 'Oswald, sans-serif' },
  { name: 'Montserrat', value: 'Montserrat, sans-serif' },
  { name: 'Roboto', value: 'Roboto, sans-serif' },
]

// Preset text styles
export const TEXT_PRESETS = [
  {
    name: 'YouTube Classic',
    fontSize: 90,
    fontFamily: 'Impact, sans-serif',
    fontWeight: 'bold' as const,
    color: '#ffffff',
    strokeColor: '#000000',
    strokeWidth: 4,
    shadow: true,
  },
  {
    name: 'Clean Modern',
    fontSize: 72,
    fontFamily: 'Montserrat, sans-serif',
    fontWeight: 'black' as const,
    color: '#ffffff',
    strokeColor: undefined,
    strokeWidth: 0,
    shadow: true,
  },
  {
    name: 'Bold Accent',
    fontSize: 84,
    fontFamily: '"Arial Black", sans-serif',
    fontWeight: 'bold' as const,
    color: '#ffcc00',
    strokeColor: '#000000',
    strokeWidth: 5,
    shadow: true,
  },
  {
    name: 'Minimal',
    fontSize: 64,
    fontFamily: 'Roboto, sans-serif',
    fontWeight: 'bold' as const,
    color: '#ffffff',
    strokeColor: undefined,
    strokeWidth: 0,
    shadow: false,
  },
]
