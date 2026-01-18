import { useEffect, useCallback } from 'react'
import { useEditorStore } from '../stores/editorStore'

// Frame rate assumption for nudging (common standard)
const FRAME_RATE = 30

export function useKeyboardShortcuts() {
  const {
    sequence,
    selectedClipId,
    currentTime,
    isPlaying,
    canUndo,
    canRedo,
    clipboardClip,
    getSequenceDuration,
    setCurrentTime,
    setIsPlaying,
    removeClipFromSequence,
    splitClipAtTime,
    undo,
    redo,
    copyClip,
    pasteClip,
  } = useEditorStore()

  const totalDuration = getSequenceDuration()

  // Find which clip the playhead is currently in
  const findClipAtPlayhead = useCallback(() => {
    let accumulatedTime = 0
    for (const clip of sequence) {
      const clipDuration = clip.outPoint - clip.inPoint
      if (currentTime >= accumulatedTime && currentTime < accumulatedTime + clipDuration) {
        const splitTimeInClip = currentTime - accumulatedTime
        return { clip, splitTimeInClip, clipDuration }
      }
      accumulatedTime += clipDuration
    }
    return null
  }, [sequence, currentTime])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore if typing in an input field
      const target = e.target as HTMLElement
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return
      }

      const isCtrl = e.ctrlKey || e.metaKey
      const isShift = e.shiftKey

      switch (e.key) {
        // Play/Pause
        case ' ':
          e.preventDefault()
          setIsPlaying(!isPlaying)
          break

        // Split at playhead
        case 'k':
        case 'K':
          e.preventDefault()
          const clipInfo = findClipAtPlayhead()
          if (clipInfo) {
            const { clip, splitTimeInClip, clipDuration } = clipInfo
            // Only split if we're not at the very start or end
            if (splitTimeInClip > 0.1 && splitTimeInClip < clipDuration - 0.1) {
              splitClipAtTime(clip.id, splitTimeInClip)
            }
          }
          break

        // Delete selected clip
        case 'Delete':
        case 'Backspace':
          if (selectedClipId && !isCtrl) {
            e.preventDefault()
            removeClipFromSequence(selectedClipId)
          }
          break

        // Nudge playhead left (1 frame or 1 second with Shift)
        case 'ArrowLeft':
          e.preventDefault()
          if (isShift) {
            // Nudge 1 second
            setCurrentTime(Math.max(0, currentTime - 1))
          } else {
            // Nudge 1 frame
            setCurrentTime(Math.max(0, currentTime - 1 / FRAME_RATE))
          }
          break

        // Nudge playhead right (1 frame or 1 second with Shift)
        case 'ArrowRight':
          e.preventDefault()
          if (isShift) {
            // Nudge 1 second
            setCurrentTime(Math.min(totalDuration, currentTime + 1))
          } else {
            // Nudge 1 frame
            setCurrentTime(Math.min(totalDuration, currentTime + 1 / FRAME_RATE))
          }
          break

        // Go to start
        case 'Home':
          e.preventDefault()
          setCurrentTime(0)
          break

        // Go to end
        case 'End':
          e.preventDefault()
          setCurrentTime(totalDuration)
          break

        // Undo (Ctrl+Z)
        case 'z':
        case 'Z':
          if (isCtrl && !isShift) {
            e.preventDefault()
            if (canUndo) {
              undo()
            }
          } else if (isCtrl && isShift) {
            e.preventDefault()
            if (canRedo) {
              redo()
            }
          }
          break

        // Copy clip (Ctrl+C)
        case 'c':
        case 'C':
          if (isCtrl && selectedClipId) {
            e.preventDefault()
            copyClip(selectedClipId)
          }
          break

        // Paste clip (Ctrl+V)
        case 'v':
        case 'V':
          if (isCtrl && clipboardClip) {
            e.preventDefault()
            pasteClip()
          }
          break
      }
    },
    [
      isPlaying,
      currentTime,
      totalDuration,
      selectedClipId,
      canUndo,
      canRedo,
      clipboardClip,
      findClipAtPlayhead,
      setIsPlaying,
      setCurrentTime,
      removeClipFromSequence,
      splitClipAtTime,
      undo,
      redo,
      copyClip,
      pasteClip,
    ]
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])
}
