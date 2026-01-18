import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { exportVideo, downloadBlob } from '../lib/export'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
}

export function ExportModal({ isOpen, onClose }: ExportModalProps) {
  const [stage, setStage] = useState('')
  const [progress, setProgress] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { videoFile, silentSections, cutPoints, videoInfo } = useEditorStore()

  const handleExport = async () => {
    if (!videoFile || !videoInfo) return

    setIsExporting(true)
    setError(null)
    setProgress(0)

    try {
      const result = await exportVideo({
        inputFile: videoFile,
        silentSections,
        cutPoints,
        duration: videoInfo.duration,
        onProgress: (s, p) => {
          setStage(s)
          setProgress(p)
        },
      })

      downloadBlob(result.data, result.filename)
      onClose()
    } catch (err) {
      console.error('Export failed:', err)
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">Export Video</h2>

        {!isExporting && !error && (
          <>
            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Silent sections to remove:</span>
                <span>{silentSections.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Cut points:</span>
                <span>{cutPoints.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Transitions:</span>
                <span>{cutPoints.filter((c) => c.transition).length}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 py-2 bg-gray-700 rounded hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleExport}
                className="flex-1 py-2 bg-green-600 rounded hover:bg-green-700 transition-colors"
              >
                Export
              </button>
            </div>
          </>
        )}

        {isExporting && (
          <div className="space-y-4">
            <p className="text-center text-gray-400">{stage}</p>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-center text-sm text-gray-500">{progress}%</p>
          </div>
        )}

        {error && (
          <div className="space-y-4">
            <p className="text-red-400 text-center">{error}</p>
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 py-2 bg-gray-700 rounded hover:bg-gray-600 transition-colors"
              >
                Close
              </button>
              <button
                onClick={handleExport}
                className="flex-1 py-2 bg-blue-600 rounded hover:bg-blue-700 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
