// src/lib/descriptionGenerator.ts

import { isGeminiInitialized } from './gemini'

export interface DescriptionRequest {
  transcription: string
  title: string
  tags: string[]
  styleDirection: string
}

export interface GeneratedDescription {
  short: string
  medium: string
  full: string
  suggestedTags: string[]
}

function buildDescriptionPrompt(request: DescriptionRequest): string {
  return `
Create a YouTube video description from this transcript.

Video title: ${request.title}
Creator style: ${request.styleDirection}
Existing tags: ${request.tags.join(', ')}

Transcript (first 3000 chars):
${request.transcription.slice(0, 3000)}

Generate a JSON response with:
{
  "short": "1-2 sentence summary for Twitter/social",
  "medium": "2-3 paragraph YouTube description with key points and call-to-action",
  "full": "Detailed description with timestamps if detectable from transcript",
  "suggestedTags": ["tag1", "tag2", ...] // 5-10 relevant tags
}

Match the creator's voice based on their style direction.
  `.trim()
}

export async function generateDescription(
  request: DescriptionRequest
): Promise<GeneratedDescription> {
  if (!isGeminiInitialized()) {
    throw new Error('Gemini API key required for description generation')
  }

  const prompt = buildDescriptionPrompt(request)
  console.log('[DescriptionGenerator] Would generate with prompt length:', prompt.length)

  // TODO: Implement actual Gemini API call and parse response
  throw new Error(
    'Description generation not yet implemented. ' +
    'Wire up Gemini API call in src/lib/descriptionGenerator.ts'
  )
}

export { buildDescriptionPrompt }
