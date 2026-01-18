import type { BusinessProfile, Project, ProjectStudioSettings } from '../types'

/**
 * Get the effective profile for a project by merging global + project overrides
 */
export function getEffectiveProfile(
  project: Project | null,
  globalProfile: BusinessProfile | null
): BusinessProfile | null {
  if (!globalProfile) return null

  if (!project?.studioSettings?.useCustomProfile) {
    return globalProfile
  }

  const override = project.studioSettings.profileOverride
  if (!override) return globalProfile

  return {
    ...globalProfile,
    ...override,
    brandColors: {
      ...globalProfile.brandColors,
      ...override.brandColors,
    },
    characters: override.characters ?? globalProfile.characters,
    socialHandles: {
      ...globalProfile.socialHandles,
      ...override.socialHandles,
    },
  }
}

/**
 * Create default studio settings for a new project
 */
export function createDefaultStudioSettings(): ProjectStudioSettings {
  return {
    title: '',
    description: '',
    tags: [],
    generatedThumbnails: [],
    useCustomProfile: false,
  }
}

/**
 * Check if profile is complete enough to use
 */
export function isProfileComplete(profile: BusinessProfile | null): boolean {
  if (!profile) return false
  return !!(profile.name && profile.creatorName)
}

/**
 * Generate a content summary from transcription for AI prompts
 */
export function getContentSummary(transcription: string | undefined, maxLength = 500): string {
  if (!transcription) return ''
  return transcription.slice(0, maxLength).trim()
}
