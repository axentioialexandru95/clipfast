import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import {
  loadFFmpeg,
  writeFile,
  extractAudio,
  readFile,
} from '../lib/ffmpeg'
import {
  detectSilence,
  analyzeAudioFromArrayBuffer,
} from '../lib/silence'
import {
  loadWhisper,
  isWhisperLoaded,
  transcribeFromAudioBuffer,
} from '../lib/whisper'
import {
  Cpu,
  Volume2,
  Sparkles,
  MessageSquare,
  Layers,
  Trash2,
  Wand2,
  Check,
  Loader2,
  FileVideo,
  Info,
} from 'lucide-react'
import { ProjectStudioPanel } from './ProjectStudioPanel'

export function ControlPanelNew() {
  const [activeTab, setActiveTab] = useState<'controls' | 'studio'>('controls')
  const [silenceThreshold, setSilenceThreshold] = useState(-40)
  const [minSilenceDuration, setMinSilenceDuration] = useState(0.5)
  const [transitionDuration, setTransitionDuration] = useState(0.5)
  const [whisperLoading, setWhisperLoading] = useState(false)

  const getTabClassName = (tabName: 'controls' | 'studio') =>
    `flex-1 px-3 py-2 text-sm font-medium ${
      activeTab === tabName
        ? 'text-accent border-b-2 border-accent'
        : 'text-muted hover:text-primary'
    }`

  const {
    assets,
    sequence,
    selectedAssetId,
    ffmpegLoaded,
    ffmpegLoading,
    isAnalyzing,
    isTranscribing,
    getAssetById,
    setFFmpegLoaded,
    setFFmpegLoading,
    setIsAnalyzing,
    setIsTranscribing,
    setAssetSilentSections,
    setTranscription,
    autoGenerateCutsFromSilence,
    applyTransitionToAll,
    clearSequence,
  } = useEditorStore()

  const selectedAsset = selectedAssetId ? getAssetById(selectedAssetId) : null

  const handleLoadFFmpeg = async () => {
    setFFmpegLoading(true)
    try {
      await loadFFmpeg((progress) => {
        console.log(`[FFmpeg] Loading: ${progress}%`)
      })
      setFFmpegLoaded(true)
    } catch (error) {
      console.error('[FFmpeg] Load failed:', error)
      alert('FFmpeg load failed. Check console.')
    } finally {
      setFFmpegLoading(false)
    }
  }

  const handleAnalyzeSilence = async () => {
    if (!selectedAsset || !ffmpegLoaded) return

    setIsAnalyzing(true)
    try {
      const response = await fetch(selectedAsset.url)
      const blob = await response.blob()
      const file = new File([blob], selectedAsset.name)

      await writeFile('input.mp4', file)
      await extractAudio('input.mp4', 'audio.wav')
      const audioData = await readFile('audio.wav')
      const audioBuffer = await analyzeAudioFromArrayBuffer(audioData.buffer as ArrayBuffer)

      const sections = await detectSilence(audioBuffer, {
        threshold: silenceThreshold,
        minDuration: minSilenceDuration,
      })

      setAssetSilentSections(selectedAsset.id, sections)
      console.log(`[Silence] Found ${sections.length} sections`)
    } catch (error) {
      console.error('[Silence] Analysis failed:', error)
      alert('Silence analysis failed. Check console.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleAutoGenerate = () => {
    if (!selectedAsset) return
    autoGenerateCutsFromSilence(selectedAsset.id)
  }

  const handleApplyTransitions = () => {
    applyTransitionToAll('fade', transitionDuration)
  }

  const handleTranscribe = async () => {
    if (!selectedAsset || !ffmpegLoaded) return

    setIsTranscribing(true)
    try {
      if (!isWhisperLoaded()) {
        setWhisperLoading(true)
        await loadWhisper((progress) => {
          console.log(`[Whisper] Loading: ${progress}%`)
        })
        setWhisperLoading(false)
      }

      const response = await fetch(selectedAsset.url)
      const blob = await response.blob()
      const file = new File([blob], selectedAsset.name)

      await writeFile('input.mp4', file)
      await extractAudio('input.mp4', 'audio_whisper.wav')
      const audioData = await readFile('audio_whisper.wav')
      const audioBuffer = await analyzeAudioFromArrayBuffer(audioData.buffer as ArrayBuffer)

      const result = await transcribeFromAudioBuffer(audioBuffer, (progress) => {
        console.log(`[Whisper] Transcribing: ${progress}%`)
      })

      setTranscription(result)
      console.log(`[Whisper] Complete: ${result.segments.length} segments`)
    } catch (error) {
      console.error('[Whisper] Transcription failed:', error)
      alert('Transcription failed. Check console.')
    } finally {
      setIsTranscribing(false)
    }
  }

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <span className="panel-title">Controls</span>
      </div>

      {/* Tab Bar */}
      <div className="flex border-b border-subtle" role="tablist">
        <button
          id="controls-tab"
          role="tab"
          aria-selected={activeTab === 'controls'}
          aria-controls="controls-panel"
          onClick={() => setActiveTab('controls')}
          className={getTabClassName('controls')}
        >
          Controls
        </button>
        <button
          id="studio-tab"
          role="tab"
          aria-selected={activeTab === 'studio'}
          aria-controls="studio-panel"
          onClick={() => setActiveTab('studio')}
          className={getTabClassName('studio')}
        >
          Studio
        </button>
      </div>

      {activeTab === 'studio' ? (
        <div id="studio-panel" role="tabpanel" aria-labelledby="studio-tab">
          <ProjectStudioPanel />
        </div>
      ) : (
        <div id="controls-panel" role="tabpanel" aria-labelledby="controls-tab">
          {/* FFmpeg Section */}
          <div className="p-4 border-b border-subtle">
            {!ffmpegLoaded ? (
              <button
                onClick={handleLoadFFmpeg}
                disabled={ffmpegLoading}
                className="btn btn-primary w-full"
              >
                {ffmpegLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading FFmpeg...
                  </>
                ) : (
                  <>
                    <Cpu className="w-4 h-4" />
                    Load FFmpeg
                  </>
                )}
              </button>
            ) : (
              <div className="flex items-center justify-center gap-2 text-success text-sm">
                <Check className="w-4 h-4" />
                FFmpeg Ready
              </div>
            )}
          </div>

          {/* Silence Detection */}
          <div className="p-4 border-b border-subtle space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-secondary">
              <Volume2 className="w-4 h-4" />
              Silence Detection
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-secondary">Threshold</span>
                  <span className="text-primary font-medium">{silenceThreshold} dB</span>
                </div>
                <input
                  type="range"
                  min="-60"
                  max="-20"
                  step="1"
                  value={silenceThreshold}
                  onChange={(e) => setSilenceThreshold(parseInt(e.target.value))}
                  className="slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-secondary">Min Duration</span>
                  <span className="text-primary font-medium">{minSilenceDuration}s</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="2"
                  step="0.1"
                  value={minSilenceDuration}
                  onChange={(e) => setMinSilenceDuration(parseFloat(e.target.value))}
                  className="slider w-full"
                />
              </div>
            </div>

            <button
              onClick={handleAnalyzeSilence}
              disabled={!selectedAsset || !ffmpegLoaded || isAnalyzing}
              className="btn w-full"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  Detect Silence
                </>
              )}
            </button>

            {selectedAsset?.silentSections && selectedAsset.silentSections.length > 0 && (
              <>
                <div className="text-center">
                  <span className="badge badge-warning">
                    {selectedAsset.silentSections.length} silences found
                  </span>
                </div>
                <button onClick={handleAutoGenerate} className="btn btn-success w-full">
                  <Wand2 className="w-4 h-4" />
                  Auto-Generate Cuts
                </button>
              </>
            )}
          </div>

          {/* Transitions */}
          <div className="p-4 border-b border-subtle space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-secondary">
              <Sparkles className="w-4 h-4" />
              Transitions
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-secondary">Duration</span>
                <span className="text-primary font-medium">{transitionDuration}s</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="2"
                step="0.1"
                value={transitionDuration}
                onChange={(e) => setTransitionDuration(parseFloat(e.target.value))}
                className="slider w-full"
              />
            </div>

            <button
              onClick={handleApplyTransitions}
              disabled={sequence.length < 2}
              className="btn btn-primary w-full"
            >
              <Sparkles className="w-4 h-4" />
              Apply Fade to All
            </button>
          </div>

          {/* Transcription */}
          <div className="p-4 border-b border-subtle space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-secondary">
              <MessageSquare className="w-4 h-4" />
              AI Transcription
            </div>

            <button
              onClick={handleTranscribe}
              disabled={!selectedAsset || !ffmpegLoaded || isTranscribing}
              className="btn w-full"
            >
              {whisperLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading Whisper...
                </>
              ) : isTranscribing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Transcribing...
                </>
              ) : (
                <>
                  <MessageSquare className="w-4 h-4" />
                  Transcribe
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Info className="w-3 h-3" />
              Uses Whisper AI (~75MB download)
            </div>
          </div>

          {/* Sequence Stats */}
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-secondary">
              <Layers className="w-4 h-4" />
              Sequence
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-base rounded-lg p-2 text-center">
                <div className="text-lg font-semibold text-primary">{assets.length}</div>
                <div className="text-xs text-muted">Assets</div>
              </div>
              <div className="bg-base rounded-lg p-2 text-center">
                <div className="text-lg font-semibold text-primary">{sequence.length}</div>
                <div className="text-xs text-muted">Clips</div>
              </div>
              <div className="bg-base rounded-lg p-2 text-center">
                <div className="text-lg font-semibold text-primary">
                  {sequence.filter((c) => c.transition).length}
                </div>
                <div className="text-xs text-muted">Transitions</div>
              </div>
            </div>

            {sequence.length > 0 && (
              <button
                onClick={() => {
                  if (confirm('Clear entire sequence?')) {
                    clearSequence()
                  }
                }}
                className="btn btn-danger w-full"
              >
                <Trash2 className="w-4 h-4" />
                Clear Sequence
              </button>
            )}
          </div>

          {/* Selected Asset Info */}
          {selectedAsset && (
            <div className="mt-auto p-4 bg-base border-t border-subtle">
              <div className="flex items-center gap-2 text-xs text-muted mb-2">
                <FileVideo className="w-3.5 h-3.5" />
                Selected Asset
              </div>
              <div className="text-sm font-medium truncate">{selectedAsset.name}</div>
              <div className="text-xs text-secondary mt-0.5">
                {selectedAsset.width}x{selectedAsset.height} &middot; {Math.round(selectedAsset.duration)}s
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
