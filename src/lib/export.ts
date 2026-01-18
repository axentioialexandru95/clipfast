import { getFFmpeg, writeFile, readFile, deleteFile } from './ffmpeg'
import { getSpeechSections } from './silence'
import type { SilentSection, CutPoint, TransitionType } from '../types'

interface ExportOptions {
  inputFile: File
  silentSections: SilentSection[]
  cutPoints: CutPoint[]
  duration: number
  onProgress?: (stage: string, percent: number) => void
}

interface ExportResult {
  data: Uint8Array
  filename: string
}

export async function exportVideo(options: ExportOptions): Promise<ExportResult> {
  const { inputFile, silentSections, cutPoints, duration, onProgress } = options
  const ff = getFFmpeg()

  onProgress?.('Preparing...', 0)

  // Write input file
  await writeFile('input.mp4', inputFile)

  // If no cuts or silences, just return the original
  if (cutPoints.length === 0 && silentSections.length === 0) {
    const data = await readFile('input.mp4')
    await deleteFile('input.mp4')
    return { data, filename: 'output.mp4' }
  }

  // Get speech sections (inverse of silence)
  const speechSections = getSpeechSections(silentSections, duration, 0.05)

  if (speechSections.length === 0) {
    throw new Error('No speech sections found - video would be empty')
  }

  onProgress?.('Cutting segments...', 10)

  // Cut each speech segment
  const segmentFiles: string[] = []
  for (let i = 0; i < speechSections.length; i++) {
    const section = speechSections[i]
    const segmentFile = `segment_${i}.mp4`

    await ff.exec([
      '-i', 'input.mp4',
      '-ss', section.start.toFixed(3),
      '-to', section.end.toFixed(3),
      '-c', 'copy',
      '-avoid_negative_ts', 'make_zero',
      segmentFile,
    ])

    segmentFiles.push(segmentFile)
    onProgress?.('Cutting segments...', 10 + Math.round((i / speechSections.length) * 30))
  }

  onProgress?.('Applying transitions...', 40)

  // Get default transition from cut points or use 'fade'
  const defaultTransition: TransitionType = cutPoints[0]?.transition || 'fade'
  const defaultDuration = cutPoints[0]?.transitionDuration || 0.5

  // Apply transitions between segments
  let currentFile = segmentFiles[0]

  if (segmentFiles.length > 1) {
    for (let i = 1; i < segmentFiles.length; i++) {
      const nextFile = segmentFiles[i]
      const outputFile = `merged_${i}.mp4`

      // Find matching cut point for this transition or use default
      const cutPoint = cutPoints.find((_, idx) => idx === i - 1)
      const transition = cutPoint?.transition || defaultTransition
      const transitionDuration = cutPoint?.transitionDuration || defaultDuration

      // Get duration of current file to calculate offset
      const currentDuration = await getVideoDuration(currentFile)
      const offset = Math.max(0, currentDuration - transitionDuration)

      try {
        await ff.exec([
          '-i', currentFile,
          '-i', nextFile,
          '-filter_complex',
          `[0:v][1:v]xfade=transition=${transition}:duration=${transitionDuration}:offset=${offset}[v];[0:a][1:a]acrossfade=d=${transitionDuration}[a]`,
          '-map', '[v]',
          '-map', '[a]',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-c:a', 'aac',
          outputFile,
        ])
      } catch {
        // If xfade fails, just concatenate
        console.warn(`Transition failed for segment ${i}, concatenating instead`)
        await concatenateTwo(currentFile, nextFile, outputFile)
      }

      // Clean up previous temp file
      if (currentFile.startsWith('merged_')) {
        await deleteFile(currentFile)
      }

      currentFile = outputFile
      onProgress?.('Applying transitions...', 40 + Math.round((i / (segmentFiles.length - 1)) * 40))
    }
  }

  onProgress?.('Finalizing...', 85)

  // Read final output
  const finalData = await readFile(currentFile)

  // Cleanup
  onProgress?.('Cleaning up...', 95)
  for (const file of segmentFiles) {
    try {
      await deleteFile(file)
    } catch { /* ignore cleanup errors */ }
  }
  try {
    await deleteFile(currentFile)
  } catch { /* ignore cleanup errors */ }
  await deleteFile('input.mp4')

  onProgress?.('Complete!', 100)

  return {
    data: finalData,
    filename: `clipfast_${Date.now()}.mp4`,
  }
}

async function getVideoDuration(filename: string): Promise<number> {
  const ff = getFFmpeg()
  let duration = 5

  const logs: string[] = []
  const logHandler = ({ message }: { message: string }) => {
    logs.push(message)
  }

  ff.on('log', logHandler)

  try {
    await ff.exec(['-i', filename, '-f', 'null', '-t', '0.001', '-'])
  } catch { /* expected error */ }

  for (const log of logs) {
    const match = log.match(/Duration:\s*(\d+):(\d+):(\d+\.?\d*)/)
    if (match) {
      const [, h, m, s] = match
      duration = parseInt(h) * 3600 + parseInt(m) * 60 + parseFloat(s)
      break
    }
  }

  return duration
}

async function concatenateTwo(file1: string, file2: string, output: string): Promise<void> {
  const ff = getFFmpeg()

  const concatContent = `file '${file1}'\nfile '${file2}'`
  await ff.writeFile('concat_temp.txt', new TextEncoder().encode(concatContent))

  await ff.exec([
    '-f', 'concat',
    '-safe', '0',
    '-i', 'concat_temp.txt',
    '-c', 'copy',
    output,
  ])

  await ff.deleteFile('concat_temp.txt')
}

export function downloadBlob(data: Uint8Array, filename: string): void {
  const blob = new Blob([new Uint8Array(data)], { type: 'video/mp4' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
