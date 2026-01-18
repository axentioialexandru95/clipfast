import { useState, useEffect, useRef } from 'react'
import { useEditorStore } from './stores/editorStore'
import { useProfileStore } from './stores/profileStore'
import { MediaLibrary } from './components/MediaLibrary'
import { SequenceTimeline } from './components/SequenceTimeline'
import { VideoPreviewNew } from './components/VideoPreviewNew'
import { ControlPanelNew } from './components/ControlPanelNew'
import { ExportModalNew } from './components/ExportModalNew'
import { ThumbnailGenerator } from './components/ThumbnailGenerator'
import { BusinessProfileSetup } from './components/BusinessProfileSetup'
import {
  isFileSystemAccessSupported,
  pickDirectory,
  createProject,
  loadProject,
  hasProject,
  saveProject,
} from './lib/filesystem'
import type { ProjectFolder } from './types'
import {
  FilmIcon,
  FolderOpen,
  Plus,
  Save,
  Download,
  X,
  AlertTriangle,
  Loader2,
  ImageIcon,
  Settings,
} from 'lucide-react'

function App() {
  const [showExportModal, setShowExportModal] = useState(false)
  const [showThumbnailGenerator, setShowThumbnailGenerator] = useState(false)
  const [showProfileSetup, setShowProfileSetup] = useState(false)
  const [isCreatingProject, setIsCreatingProject] = useState(false)
  const [projectNameInput, setProjectNameInput] = useState('')
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false)

  // Resizable panel state
  const [leftPanelWidth, setLeftPanelWidth] = useState(256)
  const [rightPanelWidth, setRightPanelWidth] = useState(288)
  const [timelineHeight, setTimelineHeight] = useState(160)
  const [isResizing, setIsResizing] = useState<'left' | 'right' | 'timeline' | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const {
    project,
    projectFolder,
    isDirty,
    assets,
    sequence,
    studioSettings,
    ffmpegLoaded,
    newProject,
    loadProject: loadProjectToStore,
    closeProject,
    markClean,
  } = useEditorStore()

  const { profile, isLoaded: profileLoaded, loadProfile } = useProfileStore()

  // Check browser support
  const isSupported = isFileSystemAccessSupported()

  // Load business profile on mount
  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  // Auto-save effect
  useEffect(() => {
    if (!project || !projectFolder || !isDirty) return

    const timeout = setTimeout(async () => {
      try {
        await saveProject(projectFolder.handle, {
          ...project,
          assets,
          sequence,
          studioSettings: studioSettings ?? undefined,
        })
        markClean()
        console.log('[AutoSave] Project saved')
      } catch (e) {
        console.error('[AutoSave] Failed:', e)
      }
    }, 2000)

    return () => clearTimeout(timeout)
  }, [project, projectFolder, isDirty, assets, sequence, studioSettings, markClean])

  // Resize handlers
  useEffect(() => {
    if (!isResizing) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return

      const rect = containerRef.current.getBoundingClientRect()

      if (isResizing === 'left') {
        const newWidth = Math.max(180, Math.min(400, e.clientX - rect.left))
        setLeftPanelWidth(newWidth)
      } else if (isResizing === 'right') {
        const newWidth = Math.max(200, Math.min(450, rect.right - e.clientX))
        setRightPanelWidth(newWidth)
      } else if (isResizing === 'timeline') {
        const newHeight = Math.max(120, Math.min(400, rect.bottom - e.clientY))
        setTimelineHeight(newHeight)
      }
    }

    const handleMouseUp = () => {
      setIsResizing(null)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.cursor = isResizing === 'timeline' ? 'ns-resize' : 'ew-resize'
    document.body.style.userSelect = 'none'

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing])

  const handleNewProject = async () => {
    if (!projectNameInput.trim()) return

    setIsCreatingProject(true)
    try {
      const handle = await pickDirectory()
      const proj = await createProject(handle, projectNameInput.trim())
      const folder: ProjectFolder = {
        handle,
        path: handle.name,
      }
      newProject(proj.name, folder)
      loadProjectToStore(proj, folder)
      setShowNewProjectDialog(false)
      setProjectNameInput('')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        console.error('Failed to create project:', e)
        alert('Failed to create project: ' + (e as Error).message)
      }
    } finally {
      setIsCreatingProject(false)
    }
  }

  const handleOpenProject = async () => {
    try {
      const handle = await pickDirectory()

      if (!(await hasProject(handle))) {
        alert('No project found in this folder')
        return
      }

      const proj = await loadProject(handle)
      const folder: ProjectFolder = {
        handle,
        path: handle.name,
      }
      loadProjectToStore(proj, folder)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        console.error('Failed to open project:', e)
        alert('Failed to open project: ' + (e as Error).message)
      }
    }
  }

  const handleCloseProject = () => {
    if (isDirty) {
      if (!confirm('Unsaved changes will be lost. Close anyway?')) {
        return
      }
    }
    closeProject()
  }

  const handleSaveNow = async () => {
    if (!project || !projectFolder) return

    try {
      await saveProject(projectFolder.handle, {
        ...project,
        assets,
        sequence,
        studioSettings: studioSettings ?? undefined,
      })
      markClean()
    } catch (e) {
      console.error('Save failed:', e)
      alert('Save failed: ' + (e as Error).message)
    }
  }

  // Browser not supported screen
  if (!isSupported) {
    return (
      <div className="min-h-screen bg-base flex items-center justify-center p-8">
        <div className="panel max-w-lg">
          <div className="panel-header">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-warning" />
              <span className="panel-title">Browser Not Supported</span>
            </div>
          </div>
          <div className="panel-body space-y-4">
            <p className="text-secondary">
              ClipFast requires the File System Access API which is not
              available in your browser.
            </p>
            <div>
              <p className="text-sm font-medium mb-2">Supported browsers:</p>
              <ul className="text-secondary text-sm space-y-1">
                <li>• Chrome 86+</li>
                <li>• Edge 86+</li>
                <li>• Opera 72+</li>
              </ul>
            </div>
            <p className="text-danger text-sm">
              Firefox and Safari are not supported.
            </p>
          </div>
        </div>
      </div>
    )
  }

  // No project open - show start screen
  if (!project) {
    return (
      <div className="min-h-screen bg-base flex flex-col">
        {/* Header */}
        <header className="border-b border-subtle px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
              <FilmIcon className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-semibold">
              Clip<span className="text-accent">Fast</span>
            </h1>
          </div>
          <span className="text-xs text-muted badge">v0.2.0</span>
        </header>

        {/* Start screen */}
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-md w-full">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold mb-3">Video Editor</h2>
              <p className="text-secondary">
                Browser-based • Local-first • No uploads
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => setShowNewProjectDialog(true)}
                className="btn btn-primary w-full py-4 text-base"
              >
                <Plus className="w-5 h-5" />
                New Project
              </button>

              <button
                onClick={handleOpenProject}
                className="btn w-full py-4 text-base"
              >
                <FolderOpen className="w-5 h-5" />
                Open Project
              </button>
            </div>

            {/* Business Profile Card */}
            {profileLoaded && (
              <div className="mt-6 p-4 bg-surface rounded-xl border border-subtle">
                {profile ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center">
                        <Settings className="w-5 h-5 text-accent" />
                      </div>
                      <div>
                        <div className="font-medium text-sm">{profile.name}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          {Object.values(profile.brandColors).map((color, i) => (
                            <div
                              key={i}
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowProfileSetup(true)}
                      className="btn btn-sm"
                    >
                      Edit Profile
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <div className="text-sm text-secondary mb-3">
                      Set up your brand for consistent thumbnails and exports
                    </div>
                    <button
                      onClick={() => setShowProfileSetup(true)}
                      className="btn btn-primary btn-sm"
                    >
                      <Settings className="w-4 h-4" />
                      Set Up Your Brand
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 p-4 bg-surface rounded-xl border border-subtle">
              <h3 className="text-sm font-medium mb-3 text-secondary">Features</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-base rounded-lg">
                  <div className="text-2xl mb-1">🔇</div>
                  <div className="text-xs text-muted">Silence Removal</div>
                </div>
                <div className="p-3 bg-base rounded-lg">
                  <div className="text-2xl mb-1">🤖</div>
                  <div className="text-xs text-muted">AI Captions</div>
                </div>
                <div className="p-3 bg-base rounded-lg">
                  <div className="text-2xl mb-1">✨</div>
                  <div className="text-xs text-muted">20+ Transitions</div>
                </div>
              </div>
            </div>

            <p className="text-center text-xs text-muted mt-6">
              All processing happens locally in your browser
            </p>
          </div>
        </main>

        {/* New Project Dialog */}
        {showNewProjectDialog && (
          <div
            className="modal-backdrop"
            onClick={() => setShowNewProjectDialog(false)}
          >
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">New Project</h3>
              </div>
              <div className="modal-body space-y-4">
                <div>
                  <label className="label">Project Name</label>
                  <input
                    type="text"
                    value={projectNameInput}
                    onChange={(e) => setProjectNameInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleNewProject()}
                    placeholder="My Project"
                    className="input"
                    autoFocus
                  />
                </div>
                <p className="text-xs text-muted">
                  You will select a folder to store your project files.
                </p>
              </div>
              <div className="modal-footer">
                <button
                  onClick={() => setShowNewProjectDialog(false)}
                  className="btn"
                >
                  Cancel
                </button>
                <button
                  onClick={handleNewProject}
                  disabled={!projectNameInput.trim() || isCreatingProject}
                  className="btn btn-primary"
                >
                  {isCreatingProject ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Create Project'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Business Profile Setup Modal */}
        {showProfileSetup && (
          <BusinessProfileSetup onClose={() => setShowProfileSetup(false)} />
        )}
      </div>
    )
  }

  // Project open - show editor
  return (
    <div ref={containerRef} className="h-screen bg-base flex flex-col overflow-hidden">
      {/* Header */}
      <header className="border-b border-subtle px-4 py-2.5 flex items-center justify-between flex-shrink-0 bg-surface">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center">
              <FilmIcon className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold">
              Clip<span className="text-accent">Fast</span>
            </span>
          </div>
          <div className="h-4 w-px bg-border-subtle" />
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{project.name}</span>
            {isDirty && (
              <span className="w-2 h-2 rounded-full bg-warning" title="Unsaved changes" />
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowProfileSetup(true)}
            className="btn btn-ghost btn-sm"
            title="Business Profile Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={handleCloseProject}
            className="btn btn-ghost btn-sm"
            title="Close Project"
          >
            <X className="w-4 h-4" />
            Close
          </button>
          <button
            onClick={handleSaveNow}
            className="btn btn-sm"
            title="Save Project"
          >
            <Save className="w-4 h-4" />
            Save
          </button>
          <button
            onClick={() => setShowThumbnailGenerator(true)}
            disabled={assets.length === 0}
            className="btn btn-sm"
            title="Create YouTube Thumbnail"
          >
            <ImageIcon className="w-4 h-4" />
            Thumbnail
          </button>
          <button
            onClick={() => setShowExportModal(true)}
            disabled={sequence.length === 0 || !ffmpegLoaded}
            className="btn btn-success btn-sm"
            title="Export Video"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex overflow-hidden">
        {/* Left panel - Media Library */}
        <aside
          className="flex-shrink-0 overflow-hidden bg-surface border-r border-subtle"
          style={{ width: leftPanelWidth }}
        >
          <MediaLibrary />
        </aside>

        {/* Left resize handle */}
        <div
          className="w-1 hover:w-1.5 bg-transparent hover:bg-accent/50 cursor-ew-resize transition-all flex-shrink-0 flex items-center justify-center group"
          onMouseDown={() => setIsResizing('left')}
        >
          <div className="w-px h-8 bg-border-subtle group-hover:bg-accent/70 transition-colors" />
        </div>

        {/* Center - Preview + Timeline */}
        <div className="flex-1 flex flex-col overflow-hidden bg-base min-w-0">
          {/* Preview */}
          <div className="flex-1 min-h-0 p-3">
            <VideoPreviewNew />
          </div>

          {/* Timeline resize handle */}
          <div
            className="h-1 hover:h-1.5 bg-transparent hover:bg-accent/50 cursor-ns-resize transition-all flex-shrink-0 flex items-center justify-center group"
            onMouseDown={() => setIsResizing('timeline')}
          >
            <div className="h-px w-16 bg-border-subtle group-hover:bg-accent/70 transition-colors" />
          </div>

          {/* Timeline */}
          <div
            className="flex-shrink-0 bg-surface overflow-hidden"
            style={{ height: timelineHeight }}
          >
            <SequenceTimeline />
          </div>
        </div>

        {/* Right resize handle */}
        <div
          className="w-1 hover:w-1.5 bg-transparent hover:bg-accent/50 cursor-ew-resize transition-all flex-shrink-0 flex items-center justify-center group"
          onMouseDown={() => setIsResizing('right')}
        >
          <div className="w-px h-8 bg-border-subtle group-hover:bg-accent/70 transition-colors" />
        </div>

        {/* Right panel - Controls */}
        <aside
          className="flex-shrink-0 overflow-y-auto bg-surface border-l border-subtle"
          style={{ width: rightPanelWidth }}
        >
          <ControlPanelNew />
        </aside>
      </main>

      {/* Export Modal */}
      {showExportModal && (
        <ExportModalNew onClose={() => setShowExportModal(false)} />
      )}

      {/* Thumbnail Generator */}
      {showThumbnailGenerator && (
        <ThumbnailGenerator onClose={() => setShowThumbnailGenerator(false)} />
      )}

      {/* Business Profile Setup Modal */}
      {showProfileSetup && (
        <BusinessProfileSetup onClose={() => setShowProfileSetup(false)} />
      )}
    </div>
  )
}

export default App
