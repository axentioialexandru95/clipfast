import { create } from 'zustand'
import type { BusinessProfile } from '../types'

const STORAGE_KEY = 'clipfast_business_profile'

const generateId = () => Math.random().toString(36).substring(2, 9)

const createDefaultProfile = (): BusinessProfile => ({
  id: generateId(),
  name: '',
  characters: [],
  brandColors: {
    primary: '#6366f1',
    secondary: '#8b5cf6',
    accent: '#22c55e',
    background: '#0f172a',
  },
  styleDirection: '',
  thumbnailStyle: 'dramatic',
  creatorName: '',
})

interface ProfileState {
  profile: BusinessProfile | null
  isLoaded: boolean

  loadProfile: () => void
  saveProfile: (profile: BusinessProfile) => void
  updateProfile: (updates: Partial<BusinessProfile>) => void
  clearProfile: () => void
  addCharacter: (name: string, imageData: string) => void
  removeCharacter: (id: string) => void
  updateCharacter: (id: string, updates: Partial<{ name: string; imageData: string }>) => void
  setBrandColors: (colors: Partial<BusinessProfile['brandColors']>) => void
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  isLoaded: false,

  loadProfile: () => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const profile = JSON.parse(stored) as BusinessProfile
        set({ profile, isLoaded: true })
      } catch {
        set({ profile: null, isLoaded: true })
      }
    } else {
      set({ profile: null, isLoaded: true })
    }
  },

  saveProfile: (profile) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
    set({ profile })
  },

  updateProfile: (updates) => {
    const { profile } = get()
    if (!profile) {
      // Create new profile with updates
      const newProfile = { ...createDefaultProfile(), ...updates }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfile))
      set({ profile: newProfile })
    } else {
      const updated = { ...profile, ...updates }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      set({ profile: updated })
    }
  },

  clearProfile: () => {
    localStorage.removeItem(STORAGE_KEY)
    set({ profile: null })
  },

  addCharacter: (name, imageData) => {
    const { profile, updateProfile } = get()
    const newCharacter = {
      id: generateId(),
      name,
      imageData,
    }
    const characters = [...(profile?.characters || []), newCharacter]
    updateProfile({ characters })
  },

  removeCharacter: (id) => {
    const { profile, updateProfile } = get()
    if (!profile) return
    const characters = profile.characters.filter((c) => c.id !== id)
    updateProfile({ characters })
  },

  updateCharacter: (id, updates) => {
    const { profile, updateProfile } = get()
    if (!profile) return
    const characters = profile.characters.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    )
    updateProfile({ characters })
  },

  setBrandColors: (colors) => {
    const { profile, updateProfile } = get()
    const brandColors = {
      ...(profile?.brandColors || createDefaultProfile().brandColors),
      ...colors,
    }
    updateProfile({ brandColors })
  },
}))
