import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import {
  TRANSITIONS,
  TRANSITION_CATEGORIES,
  getTransitionsByCategory,
} from '../lib/transitions'
import type { TransitionType } from '../types'

export function TransitionPicker() {
  const [category, setCategory] = useState<string>('all')
  const [duration, setDuration] = useState(0.5)

  const {
    selectedCutPoint,
    cutPoints,
    setTransitionForCutPoint,
    applyTransitionToAll,
  } = useEditorStore()

  const selectedCut = cutPoints.find((cp) => cp.id === selectedCutPoint)
  const filteredTransitions = getTransitionsByCategory(category)

  const handleSelectTransition = (transitionId: TransitionType) => {
    if (selectedCutPoint) {
      setTransitionForCutPoint(selectedCutPoint, transitionId, duration)
    }
  }

  const handleApplyToAll = () => {
    if (selectedCut?.transition) {
      applyTransitionToAll(selectedCut.transition, duration)
    }
  }

  return (
    <div className="bg-gray-900 rounded-lg p-4">
      <h3 className="text-lg font-semibold mb-3">Transitions</h3>

      {/* Category tabs */}
      <div className="flex gap-1 mb-4 overflow-x-auto">
        {TRANSITION_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap transition-colors ${
              category === cat
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {cat.charAt(0).toUpperCase() + cat.slice(1)}
          </button>
        ))}
      </div>

      {/* Transition grid */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-4 max-h-48 overflow-y-auto">
        {filteredTransitions.map((transition) => (
          <button
            key={transition.id}
            onClick={() => handleSelectTransition(transition.id)}
            className={`p-2 rounded border-2 transition-all text-center ${
              selectedCut?.transition === transition.id
                ? 'border-blue-500 bg-blue-500/20'
                : 'border-gray-700 hover:border-gray-500 bg-gray-800'
            }`}
          >
            <div className="w-full aspect-video bg-gradient-to-r from-blue-600 to-purple-600 rounded mb-1" />
            <span className="text-xs">{transition.name}</span>
          </button>
        ))}
      </div>

      {/* Duration slider */}
      <div className="mb-4">
        <label className="flex justify-between text-sm text-gray-400 mb-1">
          <span>Duration</span>
          <span>{duration.toFixed(1)}s</span>
        </label>
        <input
          type="range"
          min="0.1"
          max="2"
          step="0.1"
          value={duration}
          onChange={(e) => setDuration(parseFloat(e.target.value))}
          className="w-full accent-blue-500"
        />
      </div>

      {/* Apply to all button */}
      <button
        onClick={handleApplyToAll}
        disabled={!selectedCut?.transition || cutPoints.length === 0}
        className="w-full py-2 bg-green-600 rounded hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Apply to All Cuts
      </button>

      {/* Selected info */}
      {selectedCut && (
        <p className="mt-2 text-xs text-gray-500 text-center">
          Selected: Cut at {Math.floor(selectedCut.time / 60)}:
          {Math.floor(selectedCut.time % 60)
            .toString()
            .padStart(2, '0')}
          {selectedCut.transition && ` (${selectedCut.transition})`}
        </p>
      )}

      {!selectedCutPoint && cutPoints.length > 0 && (
        <p className="mt-2 text-xs text-gray-500 text-center">
          Click a cut point on the timeline to select it
        </p>
      )}

      {cutPoints.length === 0 && (
        <p className="mt-2 text-xs text-gray-500 text-center">
          Double-click on the timeline to add cut points
        </p>
      )}
    </div>
  )
}
