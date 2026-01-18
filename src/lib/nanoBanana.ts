// src/lib/nanoBanana.ts

import type { BrandColors } from '../types'

export interface ThumbnailGenerationRequest {
  title: string
  contentSummary: string
  characterPhotos: string[]       // Base64 images
  brandColors: BrandColors
  styleDirection: string
  style: 'dramatic' | 'clean' | 'colorful' | 'minimal'
}

export interface ThumbnailGenerationResult {
  imageData: string
  prompt: string
}

const STORAGE_KEY = 'nanobananapro_api_key'

export function isNanoBananaConfigured(): boolean {
  return !!localStorage.getItem(STORAGE_KEY)
}

export function initNanoBanana(apiKey: string): void {
  localStorage.setItem(STORAGE_KEY, apiKey)
}

export function getNanoBananaApiKey(): string | null {
  return localStorage.getItem(STORAGE_KEY)
}

export function clearNanoBananaApiKey(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function buildThumbnailPrompt(request: ThumbnailGenerationRequest): string {
  return `
YouTube thumbnail, ${request.style} style.
Title: "${request.title}"
Topic: ${request.contentSummary.slice(0, 200)}
Brand colors: ${request.brandColors.primary}, ${request.brandColors.secondary}, ${request.brandColors.accent}
Style: ${request.styleDirection}
Features the creator as the main subject.
High contrast, attention-grabbing, professional quality.
16:9 aspect ratio, 1280x720 pixels.
  `.trim()
}

export async function generateThumbnail(
  request: ThumbnailGenerationRequest,
  _apiKey?: string
): Promise<ThumbnailGenerationResult> {
  const prompt = buildThumbnailPrompt(request)

  // TODO: Implement actual Nano Banana Pro API call
  console.log('[NanoBanana] Would generate thumbnail with prompt:', prompt)
  console.log('[NanoBanana] Character photos:', request.characterPhotos.length)

  throw new Error(
    'Nano Banana Pro integration not yet implemented. ' +
    'Configure the API endpoint in src/lib/nanoBanana.ts'
  )
}
