import { useState } from 'react'
import { X, User, Palette, Type, Share2 } from 'lucide-react'
import { useProfileStore } from '../stores/profileStore'
import { BrandColorPicker } from './BrandColorPicker'
import { CharacterPhotoUpload } from './CharacterPhotoUpload'
import type { BusinessProfile } from '../types'

interface BusinessProfileSetupProps {
  onClose: () => void
}

const THUMBNAIL_STYLES = [
  { value: 'dramatic', label: 'Dramatic', desc: 'Bold, high contrast, emotional' },
  { value: 'clean', label: 'Clean', desc: 'Minimal, professional, sleek' },
  { value: 'colorful', label: 'Colorful', desc: 'Vibrant, energetic, playful' },
  { value: 'minimal', label: 'Minimal', desc: 'Simple, text-focused, subtle' },
] as const

export function BusinessProfileSetup({ onClose }: BusinessProfileSetupProps) {
  const { profile, saveProfile, addCharacter, removeCharacter, updateCharacter } = useProfileStore()

  const [formData, setFormData] = useState<Partial<BusinessProfile>>({
    name: profile?.name || '',
    creatorName: profile?.creatorName || '',
    styleDirection: profile?.styleDirection || '',
    thumbnailStyle: profile?.thumbnailStyle || 'dramatic',
    brandColors: profile?.brandColors || {
      primary: '#6366f1',
      secondary: '#8b5cf6',
      accent: '#22c55e',
      background: '#0f172a',
    },
    socialHandles: profile?.socialHandles || {},
  })

  const handleSave = () => {
    if (!formData.name || !formData.creatorName) {
      alert('Please fill in Profile Name and Creator Name')
      return
    }

    const newProfile: BusinessProfile = {
      id: profile?.id || Math.random().toString(36).substring(2, 9),
      name: formData.name || '',
      creatorName: formData.creatorName || '',
      characters: profile?.characters || [],
      brandColors: formData.brandColors || {
        primary: '#6366f1',
        secondary: '#8b5cf6',
        accent: '#22c55e',
        background: '#0f172a',
      },
      styleDirection: formData.styleDirection || '',
      thumbnailStyle: formData.thumbnailStyle || 'dramatic',
      socialHandles: formData.socialHandles,
    }

    saveProfile(newProfile)
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col"
        style={{ width: '90vw', maxWidth: 600, maxHeight: '85vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between bg-elevated">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-semibold">Business Profile</h2>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Basic Info */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Type className="w-4 h-4" />
              Basic Info
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Profile Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My YouTube Channel"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Creator Name</label>
                <input
                  type="text"
                  value={formData.creatorName}
                  onChange={(e) => setFormData({ ...formData, creatorName: e.target.value })}
                  placeholder="John Doe"
                  className="input"
                />
              </div>
            </div>
          </section>

          {/* Character Photos */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <User className="w-4 h-4" />
              Character Photos
            </div>
            <CharacterPhotoUpload
              characters={profile?.characters || []}
              onAdd={addCharacter}
              onRemove={removeCharacter}
              onUpdateName={(id, name) => updateCharacter(id, { name })}
            />
          </section>

          {/* Brand Colors */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Palette className="w-4 h-4" />
              Brand Colors
            </div>
            <BrandColorPicker
              colors={formData.brandColors!}
              onChange={(colors) =>
                setFormData({ ...formData, brandColors: { ...formData.brandColors!, ...colors } })
              }
            />
          </section>

          {/* Style Direction */}
          <section className="space-y-4">
            <label className="label">Style Direction</label>
            <textarea
              value={formData.styleDirection}
              onChange={(e) => setFormData({ ...formData, styleDirection: e.target.value })}
              placeholder="Bold, energetic, tech-focused. High contrast thumbnails with expressive faces."
              className="input min-h-[80px] resize-y"
            />

            <div>
              <label className="label">Thumbnail Style</label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {THUMBNAIL_STYLES.map((style) => (
                  <button
                    key={style.value}
                    onClick={() => setFormData({ ...formData, thumbnailStyle: style.value })}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      formData.thumbnailStyle === style.value
                        ? 'border-accent bg-accent/10'
                        : 'border-subtle hover:border-accent/50'
                    }`}
                  >
                    <div className="font-medium text-sm">{style.label}</div>
                    <div className="text-xs text-muted">{style.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Social Handles */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Share2 className="w-4 h-4" />
              Social Handles (optional)
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label text-xs">YouTube</label>
                <input
                  type="text"
                  value={formData.socialHandles?.youtube || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialHandles: { ...formData.socialHandles, youtube: e.target.value },
                    })
                  }
                  placeholder="@channel"
                  className="input text-sm"
                />
              </div>
              <div>
                <label className="label text-xs">Twitter</label>
                <input
                  type="text"
                  value={formData.socialHandles?.twitter || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialHandles: { ...formData.socialHandles, twitter: e.target.value },
                    })
                  }
                  placeholder="@handle"
                  className="input text-sm"
                />
              </div>
              <div>
                <label className="label text-xs">Instagram</label>
                <input
                  type="text"
                  value={formData.socialHandles?.instagram || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      socialHandles: { ...formData.socialHandles, instagram: e.target.value },
                    })
                  }
                  placeholder="@handle"
                  className="input text-sm"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-subtle flex justify-end gap-3 bg-elevated">
          <button onClick={onClose} className="btn">
            Cancel
          </button>
          <button onClick={handleSave} className="btn btn-primary">
            Save Profile
          </button>
        </div>
      </div>
    </div>
  )
}
