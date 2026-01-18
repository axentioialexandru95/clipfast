import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { useProfileStore } from '../stores/profileStore'
import {
  Type,
  Tags,
  FileText,
  Image,
  Palette,
  X,
  Plus,
  Wand2,
  Pencil,
  Sparkles,
} from 'lucide-react'

export function ProjectStudioPanel() {
  const [newTag, setNewTag] = useState('')
  const [isAddingTag, setIsAddingTag] = useState(false)

  const {
    studioSettings,
    setProjectTitle,
    setProjectDescription,
    addProjectTag,
    removeProjectTag,
    setUseCustomProfile,
  } = useEditorStore()

  const { profile } = useProfileStore()

  const handleAddTag = () => {
    const trimmed = newTag.trim()
    if (trimmed && !studioSettings?.tags.includes(trimmed)) {
      addProjectTag(trimmed)
      setNewTag('')
      setIsAddingTag(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddTag()
    } else if (e.key === 'Escape') {
      setNewTag('')
      setIsAddingTag(false)
    }
  }

  const handleGenerateDescription = () => {
    // Placeholder - will be implemented later
    // TODO: Replace with toast notification
    alert('Generate from transcript coming soon!')
  }

  const handleAIGenerateThumbnail = () => {
    // Placeholder - will be implemented later
    // TODO: Replace with toast notification
    alert('AI thumbnail generation coming soon!')
  }

  const handleManualEditThumbnail = () => {
    // Placeholder - will be implemented later
    // TODO: Replace with toast notification
    alert('Manual thumbnail editor coming soon!')
  }

  if (!studioSettings) {
    return (
      <div className="panel h-full flex flex-col">
        <div className="panel-header">
          <span className="panel-title">Studio</span>
        </div>
        <div className="panel-body flex-1">
          <div className="empty-state">
            <Sparkles className="empty-state-icon" />
            <p className="text-sm">No project open</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <span className="panel-title">Studio</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Title Section */}
        <div className="p-4 border-b border-subtle">
          <div className="flex items-center gap-2 text-sm font-medium text-secondary mb-3">
            <Type className="w-4 h-4" />
            Title
          </div>
          <input
            type="text"
            value={studioSettings.title}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="How I Built This App in..."
            className="input"
          />
        </div>

        {/* Tags Section */}
        <div className="p-4 border-b border-subtle">
          <div className="flex items-center gap-2 text-sm font-medium text-secondary mb-3">
            <Tags className="w-4 h-4" />
            Tags
          </div>
          <div className="flex flex-wrap gap-2">
            {studioSettings.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-accent-muted text-accent-hover"
              >
                {tag}
                <button
                  onClick={() => removeProjectTag(tag)}
                  className="hover:text-danger transition-colors"
                  aria-label={`Remove ${tag} tag`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {isAddingTag ? (
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => {
                  handleAddTag()
                  setIsAddingTag(false)
                }}
                placeholder="tag name"
                autoFocus
                className="px-2.5 py-1 text-xs rounded-full bg-base border border-subtle focus:border-accent focus:outline-none w-24"
              />
            ) : (
              <button
                onClick={() => setIsAddingTag(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border border-dashed border-subtle hover:border-accent hover:text-accent transition-colors"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            )}
          </div>
        </div>

        {/* Description Section */}
        <div className="p-4 border-b border-subtle">
          <div className="flex items-center gap-2 text-sm font-medium text-secondary mb-3">
            <FileText className="w-4 h-4" />
            Description
          </div>
          <textarea
            value={studioSettings.description}
            onChange={(e) => setProjectDescription(e.target.value)}
            placeholder="In this video I show you..."
            className="input min-h-[100px] resize-y mb-2"
          />
          <button
            onClick={handleGenerateDescription}
            className="btn btn-sm w-full"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Generate from transcript
          </button>
        </div>

        {/* Thumbnail Section */}
        <div className="p-4 border-b border-subtle">
          <div className="flex items-center gap-2 text-sm font-medium text-secondary mb-3">
            <Image className="w-4 h-4" />
            Thumbnail
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={handleAIGenerateThumbnail} className="btn btn-primary">
              <Wand2 className="w-4 h-4" />
              AI Generate
            </button>
            <button onClick={handleManualEditThumbnail} className="btn">
              <Pencil className="w-4 h-4" />
              Manual Edit
            </button>
          </div>
          {studioSettings.generatedThumbnails.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {studioSettings.generatedThumbnails.slice(0, 4).map((thumb) => (
                <div
                  key={thumb.id}
                  className="aspect-video rounded-lg overflow-hidden border border-subtle hover:border-accent transition-colors cursor-pointer"
                >
                  <img
                    src={thumb.imageData}
                    alt={thumb.prompt}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Branding Section */}
        <div className="p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-secondary mb-3">
            <Palette className="w-4 h-4" />
            Branding
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={studioSettings.useCustomProfile}
              onChange={(e) => setUseCustomProfile(e.target.checked)}
              className="w-4 h-4 rounded border-subtle bg-base accent-accent"
            />
            <span className="text-sm">Use custom branding</span>
          </label>
          {profile?.name && (
            <div className="mt-2 text-xs text-muted">
              Using: {profile.name}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
