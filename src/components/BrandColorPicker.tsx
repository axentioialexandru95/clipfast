import type { BrandColors } from '../types'

interface BrandColorPickerProps {
  colors: BrandColors
  onChange: (colors: Partial<BrandColors>) => void
  disabled?: boolean
}

const COLOR_LABELS: Record<keyof BrandColors, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  accent: 'Accent',
  background: 'Background',
}

export function BrandColorPicker({ colors, onChange, disabled }: BrandColorPickerProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(Object.keys(COLOR_LABELS) as Array<keyof BrandColors>).map((key) => (
        <div key={key}>
          <label className="label text-xs mb-1">{COLOR_LABELS[key]}</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={colors[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
              disabled={disabled}
              className="w-8 h-8 rounded cursor-pointer border border-subtle disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <input
              type="text"
              value={colors[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
              disabled={disabled}
              className="input text-xs py-1 flex-1 font-mono"
              placeholder="#000000"
            />
          </div>
        </div>
      ))}
    </div>
  )
}
