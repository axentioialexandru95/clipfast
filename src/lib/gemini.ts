import { GoogleGenerativeAI } from '@google/generative-ai'

let genAI: GoogleGenerativeAI | null = null

export function initGemini(apiKey: string) {
  genAI = new GoogleGenerativeAI(apiKey)
}

export function isGeminiInitialized(): boolean {
  return genAI !== null
}

// Convert base64 image to Gemini format
function base64ToGenerativePart(base64: string, mimeType: string) {
  return {
    inlineData: {
      data: base64.split(',')[1], // Remove data:image/... prefix
      mimeType,
    },
  }
}

export interface FrameAnalysis {
  score: number // 0-100 engagement score
  hasFaces: boolean
  faceCount: number
  composition: 'good' | 'average' | 'poor'
  brightness: 'good' | 'dark' | 'bright'
  suggestion: string
  bestForThumbnail: boolean
}

export interface ThumbnailSuggestion {
  title: string
  subtitle?: string
  style: 'bold' | 'minimal' | 'playful' | 'professional'
  colors: {
    primary: string
    secondary: string
    text: string
  }
}

// Analyze a single frame for thumbnail potential
export async function analyzeFrame(imageBase64: string): Promise<FrameAnalysis> {
  if (!genAI) throw new Error('Gemini not initialized. Call initGemini first.')

  // Use stable production model with higher quotas
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

  const prompt = `Analyze this video frame for YouTube thumbnail potential. Return ONLY valid JSON (no markdown, no code blocks):
{
  "score": <0-100 engagement score>,
  "hasFaces": <true/false>,
  "faceCount": <number>,
  "composition": "<good|average|poor>",
  "brightness": "<good|dark|bright>",
  "suggestion": "<brief improvement suggestion>",
  "bestForThumbnail": <true/false>
}

Consider: facial expressions, visual interest, clarity, composition, emotional impact.`

  const imagePart = base64ToGenerativePart(imageBase64, 'image/jpeg')

  const result = await model.generateContent([prompt, imagePart])
  const response = await result.response
  const text = response.text()

  try {
    // Clean up response - remove any markdown code blocks
    const cleanJson = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    return JSON.parse(cleanJson)
  } catch {
    // Return default if parsing fails
    return {
      score: 50,
      hasFaces: false,
      faceCount: 0,
      composition: 'average',
      brightness: 'good',
      suggestion: 'Could not analyze frame',
      bestForThumbnail: false,
    }
  }
}

// Analyze multiple frames and rank them
export async function analyzeFrames(
  frames: string[],
  onProgress?: (current: number, total: number) => void
): Promise<(FrameAnalysis & { frameIndex: number })[]> {
  const results: (FrameAnalysis & { frameIndex: number })[] = []

  for (let i = 0; i < frames.length; i++) {
    onProgress?.(i + 1, frames.length)

    try {
      const analysis = await analyzeFrame(frames[i])
      results.push({ ...analysis, frameIndex: i })
    } catch (error) {
      console.error(`Failed to analyze frame ${i}:`, error)
      results.push({
        score: 0,
        hasFaces: false,
        faceCount: 0,
        composition: 'poor',
        brightness: 'good',
        suggestion: 'Analysis failed',
        bestForThumbnail: false,
        frameIndex: i,
      })
    }

    // Longer delay to avoid rate limiting (1.5s between requests)
    if (i < frames.length - 1) {
      await new Promise((r) => setTimeout(r, 1500))
    }
  }

  // Sort by score descending
  return results.sort((a, b) => b.score - a.score)
}

// Generate thumbnail text suggestions based on video context
export async function suggestThumbnailText(
  frameBase64: string,
  videoTitle?: string,
  videoDescription?: string
): Promise<ThumbnailSuggestion[]> {
  if (!genAI) throw new Error('Gemini not initialized. Call initGemini first.')

  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

  const contextInfo = [
    videoTitle ? `Video title: ${videoTitle}` : '',
    videoDescription ? `Description: ${videoDescription}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const prompt = `Based on this video frame${contextInfo ? ' and context:\n' + contextInfo : ''}, suggest 3 YouTube thumbnail text options.

Return ONLY valid JSON array (no markdown, no code blocks):
[
  {
    "title": "<short, punchy title - max 4 words>",
    "subtitle": "<optional subtitle - max 3 words or null>",
    "style": "<bold|minimal|playful|professional>",
    "colors": {
      "primary": "<hex color for background/accent>",
      "secondary": "<hex color for secondary elements>",
      "text": "<hex color for text - ensure contrast>"
    }
  }
]

Make titles attention-grabbing. Use power words. Consider the visual content.`

  const imagePart = base64ToGenerativePart(frameBase64, 'image/jpeg')

  const result = await model.generateContent([prompt, imagePart])
  const response = await result.response
  const text = response.text()

  try {
    const cleanJson = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    return JSON.parse(cleanJson)
  } catch {
    // Return default suggestions
    return [
      {
        title: 'WATCH THIS',
        style: 'bold',
        colors: { primary: '#ff0000', secondary: '#ffcc00', text: '#ffffff' },
      },
      {
        title: 'Must See',
        subtitle: 'Now',
        style: 'minimal',
        colors: { primary: '#000000', secondary: '#333333', text: '#ffffff' },
      },
      {
        title: 'You Won\'t Believe',
        style: 'playful',
        colors: { primary: '#6366f1', secondary: '#8b5cf6', text: '#ffffff' },
      },
    ]
  }
}

// Generate a complete thumbnail composition suggestion
export async function generateThumbnailIdea(
  frameBase64: string,
  style: 'clickbait' | 'professional' | 'minimal' | 'dramatic'
): Promise<{
  layout: string
  textPlacement: 'left' | 'right' | 'center' | 'top' | 'bottom'
  effects: string[]
  colorScheme: string[]
}> {
  if (!genAI) throw new Error('Gemini not initialized. Call initGemini first.')

  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

  const prompt = `For this video frame, suggest a ${style} YouTube thumbnail composition.

Return ONLY valid JSON (no markdown):
{
  "layout": "<description of ideal layout>",
  "textPlacement": "<left|right|center|top|bottom>",
  "effects": ["<list of suggested effects like blur background, vignette, etc>"],
  "colorScheme": ["<3-4 hex colors that work with this frame>"]
}`

  const imagePart = base64ToGenerativePart(frameBase64, 'image/jpeg')

  const result = await model.generateContent([prompt, imagePart])
  const response = await result.response
  const text = response.text()

  try {
    const cleanJson = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    return JSON.parse(cleanJson)
  } catch {
    return {
      layout: 'Subject on right, text on left',
      textPlacement: 'left',
      effects: ['slight vignette', 'color boost'],
      colorScheme: ['#ff0000', '#ffffff', '#000000'],
    }
  }
}
