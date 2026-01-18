import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'
import type { VideoInfo, TransitionType } from '../types'

let ffmpeg: FFmpeg | null = null

export async function loadFFmpeg(
  onProgress?: (progress: number) => void
): Promise<FFmpeg> {
  if (ffmpeg && ffmpeg.loaded) {
    return ffmpeg
  }

  ffmpeg = new FFmpeg()

  ffmpeg.on('progress', ({ progress }) => {
    onProgress?.(Math.round(progress * 100))
  })

  // Load FFmpeg core from CDN
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm'

  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  })

  return ffmpeg
}

export function getFFmpeg(): FFmpeg {
  if (!ffmpeg || !ffmpeg.loaded) {
    throw new Error('FFmpeg not loaded. Call loadFFmpeg() first.')
  }
  return ffmpeg
}

export function isFFmpegLoaded(): boolean {
  return ffmpeg?.loaded ?? false
}

export async function writeFile(name: string, file: File): Promise<void> {
  const ff = getFFmpeg()
  const data = await fetchFile(file)
  await ff.writeFile(name, data)
}

export async function readFile(name: string): Promise<Uint8Array> {
  const ff = getFFmpeg()
  const data = await ff.readFile(name)
  return data as Uint8Array
}

export async function deleteFile(name: string): Promise<void> {
  const ff = getFFmpeg()
  await ff.deleteFile(name)
}

export async function getVideoInfo(inputFile: string): Promise<VideoInfo> {
  const ff = getFFmpeg()

  let duration = 0
  let width = 0
  let height = 0
  let fps = 30
  let codec = 'unknown'

  const logs: string[] = []
  const logHandler = ({ message }: { message: string }) => {
    logs.push(message)
  }

  ff.on('log', logHandler)

  try {
    await ff.exec(['-i', inputFile, '-f', 'null', '-t', '0.001', '-'])
  } catch {
    // FFmpeg returns error when outputting to null, but we get the info from logs
  }

  for (const log of logs) {
    const durationMatch = log.match(/Duration:\s*(\d+):(\d+):(\d+\.?\d*)/)
    if (durationMatch) {
      const [, h, m, s] = durationMatch
      duration = parseInt(h) * 3600 + parseInt(m) * 60 + parseFloat(s)
    }

    const videoMatch = log.match(/Video:\s*(\w+).*?,\s*(\d+)x(\d+).*?,\s*([\d.]+)\s*fps/)
    if (videoMatch) {
      const [, c, w, h, f] = videoMatch
      codec = c
      width = parseInt(w)
      height = parseInt(h)
      fps = parseFloat(f)
    }

    const resMatch = log.match(/(\d{3,4})x(\d{3,4})/)
    if (resMatch && width === 0) {
      width = parseInt(resMatch[1])
      height = parseInt(resMatch[2])
    }
  }

  return { duration, width, height, fps, codec }
}

export async function extractAudio(
  inputFile: string,
  outputFile: string
): Promise<void> {
  const ff = getFFmpeg()
  await ff.exec([
    '-i', inputFile,
    '-vn',
    '-acodec', 'pcm_s16le',
    '-ar', '16000',
    '-ac', '1',
    outputFile,
  ])
}

export async function cutVideo(
  inputFile: string,
  start: number,
  end: number,
  outputFile: string
): Promise<void> {
  const ff = getFFmpeg()
  await ff.exec([
    '-i', inputFile,
    '-ss', start.toString(),
    '-to', end.toString(),
    '-c', 'copy',
    outputFile,
  ])
}

export async function applyTransition(
  clip1: string,
  clip2: string,
  transition: TransitionType,
  duration: number,
  offset: number,
  outputFile: string
): Promise<void> {
  const ff = getFFmpeg()
  await ff.exec([
    '-i', clip1,
    '-i', clip2,
    '-filter_complex',
    `xfade=transition=${transition}:duration=${duration}:offset=${offset}`,
    '-c:a', 'copy',
    outputFile,
  ])
}

export async function concatenateClips(
  clips: string[],
  outputFile: string
): Promise<void> {
  const ff = getFFmpeg()

  const concatContent = clips.map((c) => `file '${c}'`).join('\n')
  await ff.writeFile('concat.txt', new TextEncoder().encode(concatContent))

  await ff.exec([
    '-f', 'concat',
    '-safe', '0',
    '-i', 'concat.txt',
    '-c', 'copy',
    outputFile,
  ])

  await ff.deleteFile('concat.txt')
}

export async function burnCaptions(
  inputFile: string,
  srtContent: string,
  outputFile: string
): Promise<void> {
  const ff = getFFmpeg()

  await ff.writeFile('captions.srt', new TextEncoder().encode(srtContent))

  await ff.exec([
    '-i', inputFile,
    '-vf', 'subtitles=captions.srt',
    '-c:a', 'copy',
    outputFile,
  ])

  await ff.deleteFile('captions.srt')
}

export async function exportVideo(outputFile: string): Promise<Uint8Array> {
  return readFile(outputFile)
}
