import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import {
  Download,
  Film,
  Clock,
  Layers,
  Sparkles,
  Settings,
  AlertCircle,
  RefreshCw,
  X,
  Loader2,
} from 'lucide-react'

interface ExportModalNewProps {
  onClose: () => void
}

export function ExportModalNew({ onClose }: ExportModalNewProps) {
  const [stage, setStage] = useState('')
  const [progress, setProgress] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    sequence,
    getSequenceDuration,
  } = useEditorStore()

  const sequenceDuration = getSequenceDuration()
  const clipCount = sequence.length
  const transitionCount = sequence.filter((c) => c.transition).length

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleExport = async () => {
    setIsExporting(true)
    setError(null)
    setProgress(0)

    try {
      setStage('Preparing clips...')
      setProgress(10)

      // Simulate export progress for now
      // TODO: Implement actual multi-clip export
      for (let i = 0; i < clipCount; i++) {
        setStage(`Processing clip ${i + 1} of ${clipCount}...`)
        setProgress(10 + ((i / clipCount) * 60))
        await new Promise((r) => setTimeout(r, 500))
      }

      if (transitionCount > 0) {
        setStage('Applying transitions...')
        setProgress(70)
        await new Promise((r) => setTimeout(r, 1000))
      }

      setStage('Encoding final video...')
      setProgress(85)
      await new Promise((r) => setTimeout(r, 1500))

      setStage('Complete!')
      setProgress(100)

      // TODO: Actually trigger download
      alert('Export complete (Demo mode - actual export not yet implemented)')
      onClose()
    } catch (err) {
      console.error('[Export] Failed:', err)
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download className="w-5 h-5 text-accent" />
            <h3 className="modal-title">Export Video</h3>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isExporting && !error && (
          <>
            <div className="modal-body space-y-5">
              {/* Sequence Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-base rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1.5">
                    <Layers className="w-4 h-4 text-muted" />
                  </div>
                  <div className="text-lg font-semibold">{clipCount}</div>
                  <div className="text-xs text-muted">Clips</div>
                </div>
                <div className="bg-base rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1.5">
                    <Sparkles className="w-4 h-4 text-muted" />
                  </div>
                  <div className="text-lg font-semibold">{transitionCount}</div>
                  <div className="text-xs text-muted">Transitions</div>
                </div>
                <div className="bg-base rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1.5">
                    <Clock className="w-4 h-4 text-muted" />
                  </div>
                  <div className="text-lg font-semibold timecode">
                    {formatDuration(sequenceDuration)}
                  </div>
                  <div className="text-xs text-muted">Duration</div>
                </div>
              </div>

              {/* Output Settings */}
              <div className="bg-base rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Settings className="w-4 h-4 text-muted" />
                  <span className="text-sm font-medium text-secondary">Output Settings</span>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted flex items-center gap-2">
                      <Film className="w-3.5 h-3.5" />
                      Format
                    </span>
                    <span className="font-medium">MP4 (H.264)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted">Quality</span>
                    <span className="badge badge-accent">High (CRF 18)</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={onClose} className="btn">
                Cancel
              </button>
              <button onClick={handleExport} className="btn btn-success">
                <Download className="w-4 h-4" />
                Export Video
              </button>
            </div>
          </>
        )}

        {isExporting && (
          <div className="modal-body space-y-5 py-8">
            <div className="flex items-center justify-center gap-2 text-accent">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm font-medium">{stage}</span>
            </div>

            <div className="progress">
              <div
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="text-center text-sm text-muted">{Math.round(progress)}%</div>
          </div>
        )}

        {error && (
          <>
            <div className="modal-body space-y-4 py-8">
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-danger-muted flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-danger" />
                </div>
                <div className="text-center">
                  <p className="font-medium mb-1">Export Failed</p>
                  <p className="text-sm text-muted">{error}</p>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={onClose} className="btn">
                Close
              </button>
              <button onClick={handleExport} className="btn btn-primary">
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
