import { useState, useRef, useEffect, useCallback } from 'react'
import { useEditorStore } from '../stores/editorStore'
import {
  initGemini,
  isGeminiInitialized,
  analyzeFrames,
  suggestThumbnailText,
  type FrameAnalysis,
  type ThumbnailSuggestion,
} from '../lib/gemini'
import {
  extractFrames,
  extractFrameAt,
  downloadThumbnail,
  TEXT_PRESETS,
  THUMBNAIL_WIDTH,
  THUMBNAIL_HEIGHT,
  type TextOverlay,
} from '../lib/thumbnail'
import {
  X,
  ImageIcon,
  Sparkles,
  Download,
  Loader2,
  Wand2,
  Plus,
  Trash2,
  RotateCcw,
  Key,
  ZoomIn,
  Sun,
  Contrast,
  Droplets,
} from 'lucide-react'

interface ThumbnailGeneratorProps {
  onClose: () => void
}

type Tab = 'frames' | 'text' | 'effects'

export function ThumbnailGenerator({ onClose }: ThumbnailGeneratorProps) {
  const [activeTab, setActiveTab] = useState<Tab>('frames')
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '')
  const [showApiKeyInput, setShowApiKeyInput] = useState(!isGeminiInitialized())

  // Frame state
  const [frames, setFrames] = useState<string[]>([])
  const [selectedFrameIndex, setSelectedFrameIndex] = useState(0)
  const [isExtracting, setIsExtracting] = useState(false)
  const [extractProgress, setExtractProgress] = useState({ current: 0, total: 0 })

  // AI analysis state
  const [frameAnalyses, setFrameAnalyses] = useState<(FrameAnalysis & { frameIndex: number })[]>([])
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 })
  const [textSuggestions, setTextSuggestions] = useState<ThumbnailSuggestion[]>([])

  // Text overlay state
  const [textOverlays, setTextOverlays] = useState<TextOverlay[]>([])
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null)

  // Effects state
  const [effects, setEffects] = useState({
    brightness: 1,
    contrast: 1,
    saturation: 1,
    blur: 0,
    vignette: 0,
  })
  const [zoom, setZoom] = useState(1)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const previewImageRef = useRef<HTMLImageElement | null>(null)

  const { selectedAssetId, assets, getAssetById } = useEditorStore()

  // Track which asset is being used for thumbnail
  const [thumbnailAssetId, setThumbnailAssetId] = useState<string | null>(null)

  // Use selected asset, or fall back to first asset
  const selectedAsset = thumbnailAssetId
    ? getAssetById(thumbnailAssetId)
    : selectedAssetId
    ? getAssetById(selectedAssetId)
    : assets.length > 0
    ? assets[0]
    : null

  // Auto-set thumbnail asset ID on first load
  useEffect(() => {
    if (!thumbnailAssetId && selectedAsset) {
      setThumbnailAssetId(selectedAsset.id)
    }
  }, [thumbnailAssetId, selectedAsset])

  // Initialize Gemini with API key
  const handleSetApiKey = () => {
    if (apiKey.trim()) {
      initGemini(apiKey.trim())
      localStorage.setItem('gemini_api_key', apiKey.trim())
      setShowApiKeyInput(false)
    }
  }

  // Extract frames from video
  const handleExtractFrames = async () => {
    if (!selectedAsset?.url) return

    setIsExtracting(true)
    setFrames([])
    setFrameAnalyses([])

    try {
      const extracted = await extractFrames(selectedAsset.url, 8, (current, total) => {
        setExtractProgress({ current, total })
      })
      setFrames(extracted)
      setSelectedFrameIndex(0)
    } catch (error) {
      console.error('Failed to extract frames:', error)
      alert('Failed to extract frames from video')
    } finally {
      setIsExtracting(false)
    }
  }

  // Extract frame at current video time
  const handleExtractCurrentFrame = async () => {
    if (!selectedAsset?.url) return

    const { currentTime } = useEditorStore.getState()

    try {
      const frame = await extractFrameAt(selectedAsset.url, currentTime)
      setFrames((prev) => [...prev, frame])
      setSelectedFrameIndex(frames.length)
    } catch (error) {
      console.error('Failed to extract frame:', error)
    }
  }

  // Analyze frames with Gemini
  const handleAnalyzeFrames = async () => {
    if (frames.length === 0 || !isGeminiInitialized()) return

    setIsAnalyzing(true)
    try {
      const analyses = await analyzeFrames(frames, (current, total) => {
        setAnalyzeProgress({ current, total })
      })
      setFrameAnalyses(analyses)

      // Auto-select the best frame
      if (analyses.length > 0) {
        setSelectedFrameIndex(analyses[0].frameIndex)
      }
    } catch (error) {
      console.error('AI analysis failed:', error)
      alert('AI analysis failed. Check your API key and try again.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Get AI text suggestions
  const handleGetTextSuggestions = async () => {
    if (frames.length === 0 || !isGeminiInitialized()) return

    try {
      const suggestions = await suggestThumbnailText(
        frames[selectedFrameIndex],
        selectedAsset?.name
      )
      setTextSuggestions(suggestions)
    } catch (error) {
      console.error('Failed to get suggestions:', error)
    }
  }

  // Add text overlay
  const addTextOverlay = (preset?: typeof TEXT_PRESETS[0], suggestion?: ThumbnailSuggestion) => {
    const newOverlay: TextOverlay = {
      id: Math.random().toString(36).substr(2, 9),
      text: suggestion?.title || 'YOUR TEXT',
      x: 50,
      y: 50,
      fontSize: preset?.fontSize || 72,
      fontFamily: preset?.fontFamily || 'Impact, sans-serif',
      fontWeight: preset?.fontWeight || 'bold',
      color: suggestion?.colors?.text || preset?.color || '#ffffff',
      strokeColor: preset?.strokeColor || '#000000',
      strokeWidth: preset?.strokeWidth ?? 3,
      shadow: preset?.shadow ?? true,
      rotation: 0,
    }
    setTextOverlays((prev) => [...prev, newOverlay])
    setSelectedTextId(newOverlay.id)
  }

  // Update text overlay
  const updateTextOverlay = (id: string, updates: Partial<TextOverlay>) => {
    setTextOverlays((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    )
  }

  // Delete text overlay
  const deleteTextOverlay = (id: string) => {
    setTextOverlays((prev) => prev.filter((t) => t.id !== id))
    setSelectedTextId(null)
  }

  // Render preview
  const renderPreview = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || frames.length === 0) return

    const ctx = canvas.getContext('2d')!
    const img = previewImageRef.current

    if (!img || img.src !== frames[selectedFrameIndex]) {
      const newImg = new Image()
      newImg.onload = () => {
        previewImageRef.current = newImg
        renderPreview()
      }
      newImg.src = frames[selectedFrameIndex]
      return
    }

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Apply zoom and pan
    const scaledWidth = THUMBNAIL_WIDTH * zoom
    const scaledHeight = THUMBNAIL_HEIGHT * zoom
    const offsetX = (THUMBNAIL_WIDTH - scaledWidth) / 2 + (panX / 100) * THUMBNAIL_WIDTH
    const offsetY = (THUMBNAIL_HEIGHT - scaledHeight) / 2 + (panY / 100) * THUMBNAIL_HEIGHT

    // Apply filters
    ctx.filter = `
      brightness(${effects.brightness})
      contrast(${effects.contrast})
      saturate(${effects.saturation})
      blur(${effects.blur}px)
    `.trim()

    ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight)
    ctx.filter = 'none'

    // Vignette
    if (effects.vignette > 0) {
      const gradient = ctx.createRadialGradient(
        THUMBNAIL_WIDTH / 2,
        THUMBNAIL_HEIGHT / 2,
        THUMBNAIL_WIDTH * 0.3,
        THUMBNAIL_WIDTH / 2,
        THUMBNAIL_HEIGHT / 2,
        THUMBNAIL_WIDTH * 0.7
      )
      gradient.addColorStop(0, 'rgba(0,0,0,0)')
      gradient.addColorStop(1, `rgba(0,0,0,${effects.vignette})`)
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT)
    }

    // Text overlays
    for (const overlay of textOverlays) {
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

      ctx.shadowColor = 'transparent'
      ctx.fillStyle = overlay.color
      ctx.fillText(overlay.text, 0, 0)

      // Selection indicator
      if (overlay.id === selectedTextId) {
        const metrics = ctx.measureText(overlay.text)
        ctx.strokeStyle = '#6366f1'
        ctx.lineWidth = 2
        ctx.setLineDash([5, 5])
        ctx.strokeRect(
          -metrics.width / 2 - 10,
          -overlay.fontSize / 2 - 5,
          metrics.width + 20,
          overlay.fontSize + 10
        )
      }

      ctx.restore()
    }
  }, [frames, selectedFrameIndex, effects, zoom, panX, panY, textOverlays, selectedTextId])

  // Re-render on changes
  useEffect(() => {
    renderPreview()
  }, [renderPreview])

  // Export thumbnail
  const handleExport = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const dataUrl = canvas.toDataURL('image/jpeg', 0.95)
    const filename = `${selectedAsset?.name?.replace(/\.[^/.]+$/, '') || 'thumbnail'}_thumbnail.jpg`
    downloadThumbnail(dataUrl, filename)
  }

  const analysisForSelected = frameAnalyses.find((a) => a.frameIndex === selectedFrameIndex)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col"
        style={{ width: '90vw', maxWidth: 1400, height: '85vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between bg-elevated">
          <div className="flex items-center gap-3">
            <ImageIcon className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-semibold">Thumbnail Generator</h2>
            {selectedAsset && (
              <span className="text-sm text-muted">• {selectedAsset.name}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowApiKeyInput(true)}
              className="btn btn-ghost btn-sm"
              title="API Settings"
            >
              <Key className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="btn btn-ghost btn-icon">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* API Key Input */}
        {showApiKeyInput && (
          <div className="px-5 py-3 bg-base border-b border-subtle">
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-accent" />
              <span className="text-sm">Enter Gemini API key for AI features:</span>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                className="input flex-1 max-w-xs"
              />
              <button onClick={handleSetApiKey} className="btn btn-primary btn-sm">
                Save
              </button>
              {isGeminiInitialized() && (
                <button
                  onClick={() => setShowApiKeyInput(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 flex overflow-hidden">
          {/* Left side - Preview */}
          <div className="flex-1 p-5 flex flex-col min-w-0">
            <div className="flex-1 bg-base rounded-lg flex items-center justify-center overflow-hidden">
              {frames.length === 0 ? (
                <div className="text-center p-8">
                  <ImageIcon className="w-12 h-12 text-muted mx-auto mb-3" />
                  <p className="text-muted mb-4">No frames extracted yet</p>
                  <button
                    onClick={handleExtractFrames}
                    disabled={!selectedAsset || isExtracting}
                    className="btn btn-primary"
                  >
                    {isExtracting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Extracting {extractProgress.current}/{extractProgress.total}...
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-4 h-4" />
                        Extract Frames
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={THUMBNAIL_WIDTH}
                  height={THUMBNAIL_HEIGHT}
                  className="max-w-full max-h-full rounded shadow-lg"
                  style={{ aspectRatio: '16/9' }}
                />
              )}
            </div>

            {/* Frame strip */}
            {frames.length > 0 && (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
                {frames.map((frame, index) => {
                  const analysis = frameAnalyses.find((a) => a.frameIndex === index)
                  return (
                    <button
                      key={index}
                      onClick={() => setSelectedFrameIndex(index)}
                      className={`relative flex-shrink-0 rounded-md overflow-hidden transition-all ${
                        selectedFrameIndex === index
                          ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={frame}
                        alt={`Frame ${index + 1}`}
                        className="w-24 h-14 object-cover"
                      />
                      {analysis && (
                        <div
                          className={`absolute bottom-0 left-0 right-0 text-[10px] font-bold text-center py-0.5 ${
                            analysis.score >= 70
                              ? 'bg-success text-white'
                              : analysis.score >= 50
                              ? 'bg-warning text-black'
                              : 'bg-base/80 text-white'
                          }`}
                        >
                          {analysis.score}%
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Right side - Controls */}
          <div className="w-80 border-l border-subtle bg-elevated flex flex-col">
            {/* Tabs */}
            <div className="flex border-b border-subtle">
              {(['frames', 'text', 'effects'] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-3 text-sm font-medium transition-colors ${
                    activeTab === tab
                      ? 'text-accent border-b-2 border-accent'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeTab === 'frames' && (
                <>
                  <div className="space-y-2">
                    <button
                      onClick={handleExtractFrames}
                      disabled={!selectedAsset || isExtracting}
                      className="btn w-full"
                    >
                      {isExtracting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Extracting...
                        </>
                      ) : (
                        <>
                          <ImageIcon className="w-4 h-4" />
                          Re-extract Frames
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleExtractCurrentFrame}
                      disabled={!selectedAsset}
                      className="btn btn-ghost w-full"
                    >
                      <Plus className="w-4 h-4" />
                      Add Current Frame
                    </button>
                  </div>

                  {isGeminiInitialized() && frames.length > 0 && (
                    <div className="pt-4 border-t border-subtle space-y-2">
                      <button
                        onClick={handleAnalyzeFrames}
                        disabled={isAnalyzing}
                        className="btn btn-primary w-full"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Analyzing {analyzeProgress.current}/{analyzeProgress.total}...
                          </>
                        ) : (
                          <>
                            <Wand2 className="w-4 h-4" />
                            AI Analyze Frames
                          </>
                        )}
                      </button>

                      {analysisForSelected && (
                        <div className="bg-base rounded-lg p-3 text-sm space-y-2">
                          <div className="flex justify-between">
                            <span className="text-muted">Score</span>
                            <span className="font-medium">{analysisForSelected.score}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted">Faces</span>
                            <span>{analysisForSelected.faceCount}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted">Composition</span>
                            <span className="capitalize">{analysisForSelected.composition}</span>
                          </div>
                          <p className="text-xs text-muted pt-2 border-t border-subtle">
                            {analysisForSelected.suggestion}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'text' && (
                <>
                  <div className="space-y-2">
                    <label className="label">Add Text</label>
                    <div className="grid grid-cols-2 gap-2">
                      {TEXT_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          onClick={() => addTextOverlay(preset)}
                          className="btn btn-sm text-xs"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isGeminiInitialized() && frames.length > 0 && (
                    <div className="pt-4 border-t border-subtle space-y-2">
                      <button
                        onClick={handleGetTextSuggestions}
                        className="btn btn-primary w-full btn-sm"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        AI Suggest Text
                      </button>

                      {textSuggestions.length > 0 && (
                        <div className="space-y-2">
                          {textSuggestions.map((sug, i) => (
                            <button
                              key={i}
                              onClick={() => addTextOverlay(TEXT_PRESETS[0], sug)}
                              className="w-full text-left p-2 rounded bg-base hover:bg-hover transition-colors"
                            >
                              <div className="font-medium text-sm">{sug.title}</div>
                              {sug.subtitle && (
                                <div className="text-xs text-muted">{sug.subtitle}</div>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {textOverlays.length > 0 && (
                    <div className="pt-4 border-t border-subtle space-y-3">
                      <label className="label">Text Layers</label>
                      {textOverlays.map((overlay) => (
                        <div
                          key={overlay.id}
                          className={`p-3 rounded-lg cursor-pointer transition-colors ${
                            selectedTextId === overlay.id
                              ? 'bg-accent/20 border border-accent'
                              : 'bg-base hover:bg-hover'
                          }`}
                          onClick={() => setSelectedTextId(overlay.id)}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <input
                              type="text"
                              value={overlay.text}
                              onChange={(e) =>
                                updateTextOverlay(overlay.id, { text: e.target.value })
                              }
                              className="input text-sm py-1 flex-1 mr-2"
                              onClick={(e) => e.stopPropagation()}
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                deleteTextOverlay(overlay.id)
                              }}
                              className="btn btn-ghost btn-icon p-1 text-danger"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {selectedTextId === overlay.id && (
                            <div className="space-y-3 pt-2 border-t border-subtle">
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="label text-xs">X Position</label>
                                  <input
                                    type="range"
                                    min="10"
                                    max="90"
                                    value={overlay.x}
                                    onChange={(e) =>
                                      updateTextOverlay(overlay.id, {
                                        x: parseInt(e.target.value),
                                      })
                                    }
                                    className="slider w-full"
                                  />
                                </div>
                                <div>
                                  <label className="label text-xs">Y Position</label>
                                  <input
                                    type="range"
                                    min="10"
                                    max="90"
                                    value={overlay.y}
                                    onChange={(e) =>
                                      updateTextOverlay(overlay.id, {
                                        y: parseInt(e.target.value),
                                      })
                                    }
                                    className="slider w-full"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="label text-xs">Font Size</label>
                                <input
                                  type="range"
                                  min="24"
                                  max="150"
                                  value={overlay.fontSize}
                                  onChange={(e) =>
                                    updateTextOverlay(overlay.id, {
                                      fontSize: parseInt(e.target.value),
                                    })
                                  }
                                  className="slider w-full"
                                />
                              </div>

                              <div className="flex gap-2">
                                <div>
                                  <label className="label text-xs">Color</label>
                                  <input
                                    type="color"
                                    value={overlay.color}
                                    onChange={(e) =>
                                      updateTextOverlay(overlay.id, { color: e.target.value })
                                    }
                                    className="w-10 h-8 rounded cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <label className="label text-xs">Stroke</label>
                                  <input
                                    type="color"
                                    value={overlay.strokeColor || '#000000'}
                                    onChange={(e) =>
                                      updateTextOverlay(overlay.id, {
                                        strokeColor: e.target.value,
                                      })
                                    }
                                    className="w-10 h-8 rounded cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'effects' && (
                <>
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="label flex items-center gap-1.5">
                          <Sun className="w-3.5 h-3.5" />
                          Brightness
                        </label>
                        <span className="text-xs text-muted">{effects.brightness.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="1.5"
                        step="0.05"
                        value={effects.brightness}
                        onChange={(e) =>
                          setEffects({ ...effects, brightness: parseFloat(e.target.value) })
                        }
                        className="slider w-full"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="label flex items-center gap-1.5">
                          <Contrast className="w-3.5 h-3.5" />
                          Contrast
                        </label>
                        <span className="text-xs text-muted">{effects.contrast.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="1.5"
                        step="0.05"
                        value={effects.contrast}
                        onChange={(e) =>
                          setEffects({ ...effects, contrast: parseFloat(e.target.value) })
                        }
                        className="slider w-full"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="label flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5" />
                          Saturation
                        </label>
                        <span className="text-xs text-muted">{effects.saturation.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.1"
                        value={effects.saturation}
                        onChange={(e) =>
                          setEffects({ ...effects, saturation: parseFloat(e.target.value) })
                        }
                        className="slider w-full"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="label">Vignette</label>
                        <span className="text-xs text-muted">{effects.vignette.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="0.8"
                        step="0.05"
                        value={effects.vignette}
                        onChange={(e) =>
                          setEffects({ ...effects, vignette: parseFloat(e.target.value) })
                        }
                        className="slider w-full"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-subtle space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="label flex items-center gap-1.5">
                          <ZoomIn className="w-3.5 h-3.5" />
                          Zoom
                        </label>
                        <span className="text-xs text-muted">{(zoom * 100).toFixed(0)}%</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="2"
                        step="0.05"
                        value={zoom}
                        onChange={(e) => setZoom(parseFloat(e.target.value))}
                        className="slider w-full"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label text-xs">Pan X</label>
                        <input
                          type="range"
                          min="-30"
                          max="30"
                          value={panX}
                          onChange={(e) => setPanX(parseInt(e.target.value))}
                          className="slider w-full"
                        />
                      </div>
                      <div>
                        <label className="label text-xs">Pan Y</label>
                        <input
                          type="range"
                          min="-30"
                          max="30"
                          value={panY}
                          onChange={(e) => setPanY(parseInt(e.target.value))}
                          className="slider w-full"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setEffects({ brightness: 1, contrast: 1, saturation: 1, blur: 0, vignette: 0 })
                      setZoom(1)
                      setPanX(0)
                      setPanY(0)
                    }}
                    className="btn btn-ghost w-full"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset Effects
                  </button>
                </>
              )}
            </div>

            {/* Export button */}
            <div className="p-4 border-t border-subtle">
              <button
                onClick={handleExport}
                disabled={frames.length === 0}
                className="btn btn-success w-full"
              >
                <Download className="w-4 h-4" />
                Download Thumbnail
              </button>
              <p className="text-xs text-muted text-center mt-2">
                1280×720 JPEG (YouTube recommended)
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
