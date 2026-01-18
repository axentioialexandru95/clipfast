import { useRef } from 'react'
import { Plus, X, User } from 'lucide-react'
import type { CharacterPhoto } from '../types'

interface CharacterPhotoUploadProps {
  characters: CharacterPhoto[]
  onAdd: (name: string, imageData: string) => void
  onRemove: (id: string) => void
  onUpdateName: (id: string, name: string) => void
  disabled?: boolean
  maxCharacters?: number
}

export function CharacterPhotoUpload({
  characters,
  onAdd,
  onRemove,
  onUpdateName,
  disabled,
  maxCharacters = 5,
}: CharacterPhotoUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file')
      return
    }

    // Convert to base64
    const reader = new FileReader()
    reader.onload = () => {
      const imageData = reader.result as string
      onAdd('New Character', imageData)
    }
    reader.readAsDataURL(file)

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const canAddMore = characters.length < maxCharacters

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {characters.map((char) => (
          <div
            key={char.id}
            className="relative group w-20"
          >
            <div className="w-20 h-20 rounded-lg overflow-hidden bg-base border border-subtle">
              {char.imageData ? (
                <img
                  src={char.imageData}
                  alt={char.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <User className="w-8 h-8 text-muted" />
                </div>
              )}
            </div>
            <button
              onClick={() => onRemove(char.id)}
              disabled={disabled}
              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-danger text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0"
            >
              <X className="w-3 h-3" />
            </button>
            <input
              type="text"
              value={char.name}
              onChange={(e) => onUpdateName(char.id, e.target.value)}
              disabled={disabled}
              className="mt-1 w-full text-xs text-center bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-accent rounded px-1"
              placeholder="Name"
            />
          </div>
        ))}

        {canAddMore && (
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="w-20 h-20 rounded-lg border-2 border-dashed border-subtle hover:border-accent flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-5 h-5 text-muted" />
            <span className="text-[10px] text-muted">Add</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      {characters.length === 0 && (
        <p className="text-xs text-muted">
          Add photos of yourself or team members for AI thumbnail generation
        </p>
      )}
    </div>
  )
}
