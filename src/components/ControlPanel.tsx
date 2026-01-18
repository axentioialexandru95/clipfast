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

export function ControlPanel() {
  const [silenceThreshold, setSilenceThreshold] = useState(-40)
  const [minSilenceDuration, setMinSilenceDuration] = useState(0.5)
  const [whisperLoading, setWhisperLoading] = useState(false)
  const [whisperLoaded, setWhisperLoaded] = useState(false)

  const {
    videoFile,
    ffmpegLoaded,
    ffmpegLoading,
    isAnalyzing,
    isTranscribing,
    silentSections,
    setFFmpegLoaded,
    setFFmpegLoading,
    setIsAnalyzing,
    setIsTranscribing,
    setSilentSections,
    setTranscription,
    autoGenerateCutPoints,
    reset,
  } = useEditorStore()

  const handleLoadFFmpeg = async () => {
    setFFmpegLoading(true)
    try {
      await loadFFmpeg((progress) => {
        console.log(`Loading FFmpeg: ${progress}%`)
      })
      setFFmpegLoaded(true)
    } catch (error) {
      console.error('Failed to load FFmpeg:', error)
      alert('Failed to load FFmpeg. Check console for details.')
    } finally {
      setFFmpegLoading(false)
    }
  }

  const handleAnalyzeSilence = async () => {
    if (!videoFile || !ffmpegLoaded) return

    setIsAnalyzing(true)
    try {
      await writeFile('input.mp4', videoFile)
      await extractAudio('input.mp4', 'audio.wav')
      const audioData = await readFile('audio.wav')
      const audioBuffer = await analyzeAudioFromArrayBuffer(audioData.buffer)
      const sections = await detectSilence(audioBuffer, {
        threshold: silenceThreshold,
        minDuration: minSilenceDuration,
      })

      setSilentSections(sections)
      console.log(`Found ${sections.length} silent sections`)
    } catch (error) {
      console.error('Failed to analyze silence:', error)
      alert('Failed to analyze video. Check console for details.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleTranscribe = async () => {
    if (!videoFile || !ffmpegLoaded) return

    setIsTranscribing(true)
    try {
      // Load Whisper if not loaded
      if (!isWhisperLoaded()) {
        setWhisperLoading(true)
        await loadWhisper((progress) => {
          console.log(`Loading Whisper: ${progress}%`)
        })
        setWhisperLoaded(true)
        setWhisperLoading(false)
      }

      // Extract audio if not already done
      await writeFile('input.mp4', videoFile)
      await extractAudio('input.mp4', 'audio_whisper.wav')
      const audioData = await readFile('audio_whisper.wav')
      const audioBuffer = await analyzeAudioFromArrayBuffer(audioData.buffer)

      // Transcribe
      const result = await transcribeFromAudioBuffer(audioBuffer, (progress) => {
        console.log(`Transcribing: ${progress}%`)
      })

      setTranscription(result)
      console.log(`Transcription complete: ${result.segments.length} segments`)
    } catch (error) {
      console.error('Failed to transcribe:', error)
      alert('Failed to transcribe video. Check console for details.')
    } finally {
      setIsTranscribing(false)
    }
  }

  const handleAutoGenerateCuts = () => {
    autoGenerateCutPoints()
  }

  return (
    <div className="bg-gray-900 rounded-lg p-4 space-y-4">
      <h3 className="text-lg font-semibold">Controls</h3>

      {/* FFmpeg loader */}
      {!ffmpegLoaded && (
        <button
          onClick={handleLoadFFmpeg}
          disabled={ffmpegLoading}
          className="w-full py-2 bg-blue-600 rounded hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {ffmpegLoading ? 'Loading FFmpeg...' : 'Load FFmpeg'}
        </button>
      )}

      {ffmpegLoaded && (
        <p className="text-sm text-green-500">FFmpeg loaded</p>
      )}

      {/* Silence detection settings */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-gray-400">Silence Detection</h4>

        <div>
          <label className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Threshold</span>
            <span>{silenceThreshold} dB</span>
          </label>
          <input
            type="range"
            min="-60"
            max="-20"
            step="1"
            value={silenceThreshold}
            onChange={(e) => setSilenceThreshold(parseInt(e.target.value))}
            className="w-full accent-blue-500"
          />
        </div>

        <div>
          <label className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Min Duration</span>
            <span>{minSilenceDuration}s</span>
          </label>
          <input
            type="range"
            min="0.2"
            max="2"
            step="0.1"
            value={minSilenceDuration}
            onChange={(e) => setMinSilenceDuration(parseFloat(e.target.value))}
            className="w-full accent-blue-500"
          />
        </div>

        <button
          onClick={handleAnalyzeSilence}
          disabled={!videoFile || !ffmpegLoaded || isAnalyzing}
          className="w-full py-2 bg-purple-600 rounded hover:bg-purple-700 transition-colors disabled:opacity-50"
        >
          {isAnalyzing ? 'Analyzing...' : 'Detect Silence'}
        </button>
      </div>

      {/* Auto cut button */}
      {silentSections.length > 0 && (
        <button
          onClick={handleAutoGenerateCuts}
          className="w-full py-2 bg-orange-600 rounded hover:bg-orange-700 transition-colors"
        >
          Auto-Generate Cuts ({silentSections.length})
        </button>
      )}

      {/* Transcription */}
      <div className="border-t border-gray-700 pt-4">
        <h4 className="text-sm font-medium text-gray-400 mb-3">Transcription</h4>
        <button
          onClick={handleTranscribe}
          disabled={!videoFile || !ffmpegLoaded || isTranscribing}
          className="w-full py-2 bg-indigo-600 rounded hover:bg-indigo-700 transition-colors disabled:opacity-50"
        >
          {whisperLoading
            ? 'Loading Whisper...'
            : isTranscribing
              ? 'Transcribing...'
              : 'Transcribe (AI Captions)'}
        </button>
        <p className="text-xs text-gray-500 mt-1 text-center">
          Uses Whisper AI (~75MB download)
        </p>
      </div>

      {/* Reset button */}
      {videoFile && (
        <button
          onClick={reset}
          className="w-full py-2 bg-gray-700 rounded hover:bg-gray-600 transition-colors"
        >
          Reset / New Video
        </button>
      )}
    </div>
  )
}
