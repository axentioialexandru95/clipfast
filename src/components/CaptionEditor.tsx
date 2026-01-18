import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { toSRT, toVTT } from '../lib/whisper'

export function CaptionEditor() {
  const { transcription, setTranscription, setCurrentTime } = useEditorStore()
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editText, setEditText] = useState('')

  if (!transcription || transcription.segments.length === 0) {
    return (
      <div className="bg-gray-900 rounded-lg p-4">
        <h3 className="text-lg font-semibold mb-3">Captions</h3>
        <p className="text-sm text-gray-500 text-center py-4">
          Generate captions using the "Transcribe" button
        </p>
      </div>
    )
  }

  const handleSegmentClick = (index: number) => {
    const segment = transcription.segments[index]
    setCurrentTime(segment.start)
  }

  const handleEditStart = (index: number) => {
    setEditingIndex(index)
    setEditText(transcription.segments[index].text)
  }

  const handleEditSave = () => {
    if (editingIndex === null) return

    const newSegments = [...transcription.segments]
    newSegments[editingIndex] = {
      ...newSegments[editingIndex],
      text: editText,
    }

    setTranscription({
      ...transcription,
      segments: newSegments,
      fullText: newSegments.map((s) => s.text).join(' '),
    })

    setEditingIndex(null)
    setEditText('')
  }

  const handleEditCancel = () => {
    setEditingIndex(null)
    setEditText('')
  }

  const handleDelete = (index: number) => {
    const newSegments = transcription.segments.filter((_, i) => i !== index)
    setTranscription({
      ...transcription,
      segments: newSegments,
      fullText: newSegments.map((s) => s.text).join(' '),
    })
  }

  const handleDownloadSRT = () => {
    const srt = toSRT(transcription.segments)
    downloadText(srt, 'captions.srt')
  }

  const handleDownloadVTT = () => {
    const vtt = toVTT(transcription.segments)
    downloadText(vtt, 'captions.vtt')
  }

  return (
    <div className="bg-gray-900 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold">Captions</h3>
        <div className="flex gap-2">
          <button
            onClick={handleDownloadSRT}
            className="px-2 py-1 text-xs bg-gray-700 rounded hover:bg-gray-600"
          >
            SRT
          </button>
          <button
            onClick={handleDownloadVTT}
            className="px-2 py-1 text-xs bg-gray-700 rounded hover:bg-gray-600"
          >
            VTT
          </button>
        </div>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {transcription.segments.map((segment, index) => (
          <div
            key={index}
            className="p-2 bg-gray-800 rounded hover:bg-gray-750 cursor-pointer group"
            onClick={() => handleSegmentClick(index)}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs text-gray-500 font-mono whitespace-nowrap">
                {formatTime(segment.start)}
              </span>

              {editingIndex === index ? (
                <div className="flex-1" onClick={(e) => e.stopPropagation()}>
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full p-1 bg-gray-700 rounded text-sm resize-none"
                    rows={2}
                    autoFocus
                  />
                  <div className="flex gap-1 mt-1">
                    <button
                      onClick={handleEditSave}
                      className="px-2 py-0.5 text-xs bg-green-600 rounded"
                    >
                      Save
                    </button>
                    <button
                      onClick={handleEditCancel}
                      className="px-2 py-0.5 text-xs bg-gray-600 rounded"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="flex-1 text-sm">{segment.text}</p>
              )}

              {editingIndex !== index && (
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleEditStart(index)
                    }}
                    className="p-1 text-gray-400 hover:text-white"
                    title="Edit"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(index)
                    }}
                    className="p-1 text-gray-400 hover:text-red-400"
                    title="Delete"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-2 text-xs text-gray-500 text-center">
        {transcription.segments.length} segments | Click to seek
      </p>
    </div>
  )
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function downloadText(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
