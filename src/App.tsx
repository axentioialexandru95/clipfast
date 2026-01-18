import { useState } from 'react'
import { useEditorStore } from './stores/editorStore'
import { VideoUploader } from './components/VideoUploader'
import { VideoPreview } from './components/VideoPreview'
import { Timeline } from './components/Timeline'
import { TransitionPicker } from './components/TransitionPicker'
import { ControlPanel } from './components/ControlPanel'
import { CaptionEditor } from './components/CaptionEditor'
import { ExportModal } from './components/ExportModal'

function App() {
  const [showExportModal, setShowExportModal] = useState(false)
  const { videoFile, ffmpegLoaded } = useEditorStore()

  return (
    <div className="min-h-screen bg-gray-950 pb-12">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">
            <span className="text-blue-500">Clip</span>Fast
          </h1>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-gray-800 rounded hover:bg-gray-700 transition-colors"
            >
              GitHub
            </a>
            <button
              onClick={() => setShowExportModal(true)}
              disabled={!videoFile || !ffmpegLoaded}
              className="px-4 py-2 bg-green-600 rounded hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Export
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="p-6">
        {!videoFile ? (
          <div className="max-w-2xl mx-auto mt-20">
            <VideoUploader />
            <div className="mt-8 text-center text-gray-500">
              <h2 className="text-xl font-semibold mb-2">
                Browser-Based Video Editor
              </h2>
              <p className="text-sm">
                Auto-remove silences, add transitions, generate captions.
                <br />
                Everything runs in your browser - no uploads required.
              </p>
              <div className="mt-6 flex justify-center gap-8 text-xs">
                <div>
                  <div className="text-2xl mb-1">🔇</div>
                  <div>Auto Silence Removal</div>
                </div>
                <div>
                  <div className="text-2xl mb-1">✨</div>
                  <div>20+ Transitions</div>
                </div>
                <div>
                  <div className="text-2xl mb-1">📝</div>
                  <div>AI Captions</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Video preview - takes up more space */}
            <div className="lg:col-span-3 space-y-4">
              <VideoPreview />
              <Timeline />
            </div>

            {/* Side panels */}
            <div className="space-y-4">
              <ControlPanel />
              <TransitionPicker />
              <CaptionEditor />
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 px-6 py-2 text-xs text-gray-500">
        <div className="flex justify-between items-center">
          <span>ClipFast v0.1.0 - Open Source Video Editor</span>
          <span>All processing happens locally in your browser</span>
        </div>
      </footer>

      {/* Export Modal */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      />
    </div>
  )
}

export default App
