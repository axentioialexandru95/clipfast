import { useState, useRef, useCallback } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { pickVideoFiles, copyToMedia } from '../lib/filesystem'
import type { MediaAsset } from '../types'
import { Film, Plus, Trash2, ListPlus, Volume2 } from 'lucide-react'

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9)
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  assetId: string | null
}

export function MediaLibrary() {
  const [isImporting, setIsImporting] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    assetId: null,
  })
  const dropRef = useRef<HTMLDivElement>(null)

  const {
    project,
    projectFolder,
    assets,
    selectedAssetId,
    addAsset,
    removeAsset,
    setSelectedAsset,
    addClipToSequence,
  } = useEditorStore()

  const handleImport = async () => {
    if (!project || !projectFolder) return

    setIsImporting(true)
    try {
      const files = await pickVideoFiles()

      for (const file of files) {
        // Copy to project media folder
        const { relativePath, fileHandle } = await copyToMedia(
          projectFolder.handle,
          file
        )

        // Get video info
        const url = URL.createObjectURL(file)
        let info = {
          duration: 0,
          width: 0,
          height: 0,
          fps: 0,
          codec: '',
        }

        // Get video info from video element (simpler than FFmpeg for metadata)
        info = await getVideoInfoFromElement(url)

        // Generate thumbnail
        const thumbnail = await generateThumbnail(url)

        const asset: MediaAsset = {
          id: generateId(),
          relativePath,
          handle: fileHandle,
          url,
          name: file.name,
          duration: info.duration,
          width: info.width,
          height: info.height,
          fps: info.fps || 30,
          codec: info.codec || 'unknown',
          thumbnail,
        }

        addAsset(asset)
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        console.error('Import failed:', e)
        alert('IMPORT FAILED: ' + (e as Error).message)
      }
    } finally {
      setIsImporting(false)
    }
  }

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      if (!project || !projectFolder) return

      const items = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith('video/')
      )

      if (items.length === 0) return

      setIsImporting(true)
      try {
        for (const file of items) {
          const { relativePath, fileHandle } = await copyToMedia(
            projectFolder.handle,
            file
          )

          const url = URL.createObjectURL(file)
          const info = await getVideoInfoFromElement(url)
          const thumbnail = await generateThumbnail(url)

          const asset: MediaAsset = {
            id: generateId(),
            relativePath,
            handle: fileHandle,
            url,
            name: file.name,
            duration: info.duration,
            width: info.width,
            height: info.height,
            fps: info.fps || 30,
            codec: info.codec || 'unknown',
            thumbnail,
          }

          addAsset(asset)
        }
      } catch (e) {
        console.error('Drop import failed:', e)
      } finally {
        setIsImporting(false)
      }
    },
    [project, projectFolder, addAsset]
  )

  const handleContextMenu = (e: React.MouseEvent, assetId: string) => {
    e.preventDefault()
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      assetId,
    })
  }

  const closeContextMenu = () => {
    setContextMenu({ visible: false, x: 0, y: 0, assetId: null })
  }

  const handleAddToSequence = () => {
    if (contextMenu.assetId) {
      addClipToSequence(contextMenu.assetId)
    }
    closeContextMenu()
  }

  const handleDeleteAsset = () => {
    if (contextMenu.assetId) {
      if (confirm('DELETE THIS ASSET?')) {
        removeAsset(contextMenu.assetId)
      }
    }
    closeContextMenu()
  }

  // Close context menu on click outside
  const handleClickOutside = () => {
    if (contextMenu.visible) {
      closeContextMenu()
    }
  }

  if (!project) {
    return (
      <div className="panel h-full flex flex-col">
        <div className="panel-header">
          <span className="panel-title">Media Library</span>
        </div>
        <div className="panel-body flex-1">
          <div className="empty-state">
            <Film className="empty-state-icon" />
            <p className="text-sm">No project open</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="panel h-full flex flex-col" onClick={handleClickOutside}>
      <div className="panel-header">
        <span className="panel-title">Media Library</span>
        <span className="badge">{assets.length}</span>
      </div>

      <div className="p-3 border-b border-subtle">
        <button
          onClick={handleImport}
          disabled={isImporting}
          className="btn btn-primary w-full"
        >
          <Plus className="w-4 h-4" />
          {isImporting ? 'Importing...' : 'Import Media'}
        </button>
      </div>

      <div
        ref={dropRef}
        className={`flex-1 overflow-y-auto p-3 space-y-2 transition-colors ${
          isDragOver ? 'bg-hover' : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragOver(true)
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          setIsDragOver(false)
          handleDrop(e)
        }}
      >
        {assets.length === 0 ? (
          <div className="empty-state h-full">
            <Film className="empty-state-icon" />
            <p className="text-sm mb-1">Drop files here</p>
            <p className="text-xs text-muted">or click Import Media</p>
          </div>
        ) : (
          assets.map((asset) => (
            <div
              key={asset.id}
              className={`card cursor-pointer ${
                selectedAssetId === asset.id ? 'selected' : ''
              }`}
              onClick={() => setSelectedAsset(asset.id)}
              onDoubleClick={() => addClipToSequence(asset.id)}
              onContextMenu={(e) => handleContextMenu(e, asset.id)}
            >
              {asset.thumbnail ? (
                <div
                  className="thumbnail"
                  style={{ backgroundImage: `url(${asset.thumbnail})` }}
                />
              ) : (
                <div className="thumbnail-placeholder">
                  <Film className="w-6 h-6 text-muted" />
                </div>
              )}
              <div className="p-2">
                <div className="text-sm truncate font-medium" title={asset.name}>
                  {asset.name}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-secondary timecode">
                    {formatDuration(asset.duration)}
                  </span>
                  {asset.silentSections && asset.silentSections.length > 0 && (
                    <span className="badge badge-warning text-xs">
                      <Volume2 className="w-3 h-3 mr-1" />
                      {asset.silentSections.length}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Context Menu */}
      {contextMenu.visible && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <div className="context-menu-item" onClick={handleAddToSequence}>
            <ListPlus className="w-4 h-4" />
            Add to Sequence
          </div>
          <div className="context-menu-item">
            <Volume2 className="w-4 h-4" />
            Detect Silence
          </div>
          <div className="context-menu-item danger" onClick={handleDeleteAsset}>
            <Trash2 className="w-4 h-4" />
            Delete
          </div>
        </div>
      )}
    </div>
  )
}

// Helper: Get video info from video element
async function getVideoInfoFromElement(
  url: string
): Promise<{ duration: number; width: number; height: number; fps: number; codec: string }> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.crossOrigin = 'anonymous'

    video.onloadedmetadata = () => {
      resolve({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        fps: 30, // Can't get FPS from video element
        codec: 'unknown',
      })
      // Don't revoke URL here - it's still needed for thumbnail and playback
    }

    video.onerror = (e) => {
      console.error('Error loading video metadata:', e)
      resolve({
        duration: 0,
        width: 0,
        height: 0,
        fps: 30,
        codec: 'unknown',
      })
    }

    video.src = url
  })
}

// Helper: Generate thumbnail from video
async function generateThumbnail(url: string): Promise<string> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'auto'
    video.muted = true
    video.crossOrigin = 'anonymous'
    video.playsInline = true

    const cleanup = () => {
      video.onloadeddata = null
      video.onseeked = null
      video.onerror = null
      video.oncanplay = null
    }

    video.oncanplay = () => {
      // Seek to 1 second or 10% of duration
      const seekTime = Math.min(1, video.duration * 0.1)
      video.currentTime = seekTime
    }

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 320
        canvas.height = 180

        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          cleanup()
          resolve(canvas.toDataURL('image/jpeg', 0.8))
        } else {
          cleanup()
          resolve('')
        }
      } catch (e) {
        console.error('Error generating thumbnail:', e)
        cleanup()
        resolve('')
      }
    }

    video.onerror = (e) => {
      console.error('Error loading video for thumbnail:', e)
      cleanup()
      resolve('')
    }

    video.src = url
    video.load()
  })
}
