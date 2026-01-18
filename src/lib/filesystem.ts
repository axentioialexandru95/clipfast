import type { Project, MediaAsset } from '../types'

const PROJECT_FILENAME = 'project.clipfast'
const MEDIA_FOLDER = 'media'

// Check if File System Access API is available
export function isFileSystemAccessSupported(): boolean {
  return 'showDirectoryPicker' in window
}

// Open a directory picker
export async function pickDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error('File System Access API not supported')
  }

  const handle = await window.showDirectoryPicker({
    mode: 'readwrite',
    startIn: 'videos',
  })

  return handle
}

// Pick video files to import
export async function pickVideoFiles(): Promise<File[]> {
  if (!window.showOpenFilePicker) {
    throw new Error('File System Access API not supported')
  }

  const handles = await window.showOpenFilePicker({
    multiple: true,
    types: [
      {
        description: 'Video files',
        accept: {
          'video/*': ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.m4v'],
        },
      },
    ],
  })

  const files = await Promise.all(handles.map((h) => h.getFile()))
  return files
}

// Create a new project in a directory
export async function createProject(
  handle: FileSystemDirectoryHandle,
  name: string
): Promise<Project> {
  // Create media folder
  await handle.getDirectoryHandle(MEDIA_FOLDER, { create: true })

  // Create project file
  const project: Project = {
    id: generateId(),
    name,
    version: '1.0',
    assets: [],
    sequence: [],
    createdAt: new Date().toISOString(),
    modifiedAt: new Date().toISOString(),
  }

  await saveProject(handle, project)

  return project
}

// Save project to file
export async function saveProject(
  handle: FileSystemDirectoryHandle,
  project: Project
): Promise<void> {
  const fileHandle = await handle.getFileHandle(PROJECT_FILENAME, { create: true })
  const writable = await fileHandle.createWritable()

  // Remove non-serializable properties from assets
  const cleanProject = {
    ...project,
    modifiedAt: new Date().toISOString(),
    assets: project.assets.map((a) => ({
      ...a,
      handle: undefined,
      url: undefined, // URLs are not serializable
    })),
  }

  await writable.write(JSON.stringify(cleanProject, null, 2))
  await writable.close()
}

// Load project from file
export async function loadProject(
  handle: FileSystemDirectoryHandle
): Promise<Project> {
  const fileHandle = await handle.getFileHandle(PROJECT_FILENAME)
  const file = await fileHandle.getFile()
  const content = await file.text()

  const project: Project = JSON.parse(content)

  // Restore file handles and URLs for assets
  const mediaHandle = await handle.getDirectoryHandle(MEDIA_FOLDER)

  for (const asset of project.assets) {
    try {
      if (asset.relativePath.startsWith(MEDIA_FOLDER + '/')) {
        const filename = asset.relativePath.substring(MEDIA_FOLDER.length + 1)
        asset.handle = await mediaHandle.getFileHandle(filename)
        const file = await asset.handle.getFile()
        asset.url = URL.createObjectURL(file)
      }
    } catch (e) {
      console.warn(`Failed to restore asset: ${asset.relativePath}`, e)
      // Asset file is missing - keep asset in project but mark as broken
    }
  }

  return project
}

// Check if directory contains a project
export async function hasProject(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  try {
    await handle.getFileHandle(PROJECT_FILENAME)
    return true
  } catch {
    return false
  }
}

// Copy a file to the project's media folder
export async function copyToMedia(
  handle: FileSystemDirectoryHandle,
  file: File
): Promise<{ relativePath: string; fileHandle: FileSystemFileHandle }> {
  const mediaHandle = await handle.getDirectoryHandle(MEDIA_FOLDER, { create: true })

  // Generate unique filename if needed
  let filename = file.name
  let counter = 1

  while (true) {
    try {
      await mediaHandle.getFileHandle(filename)
      // File exists, generate new name
      const ext = file.name.lastIndexOf('.')
      if (ext > 0) {
        filename = `${file.name.slice(0, ext)}_${counter}${file.name.slice(ext)}`
      } else {
        filename = `${file.name}_${counter}`
      }
      counter++
    } catch {
      // File doesn't exist, we can use this name
      break
    }
  }

  // Create and write file
  const fileHandle = await mediaHandle.getFileHandle(filename, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(file)
  await writable.close()

  return {
    relativePath: `${MEDIA_FOLDER}/${filename}`,
    fileHandle,
  }
}

// Get file from asset
export async function getAssetFile(
  handle: FileSystemDirectoryHandle,
  asset: MediaAsset
): Promise<File> {
  if (asset.handle) {
    return asset.handle.getFile()
  }

  // Fallback: try to get file from relative path
  const parts = asset.relativePath.split('/')
  let currentHandle: FileSystemDirectoryHandle = handle

  for (let i = 0; i < parts.length - 1; i++) {
    currentHandle = await currentHandle.getDirectoryHandle(parts[i])
  }

  const fileHandle = await currentHandle.getFileHandle(parts[parts.length - 1])
  return fileHandle.getFile()
}

// Delete asset file from project
export async function deleteAssetFile(
  handle: FileSystemDirectoryHandle,
  asset: MediaAsset
): Promise<void> {
  const parts = asset.relativePath.split('/')
  let currentHandle: FileSystemDirectoryHandle = handle

  for (let i = 0; i < parts.length - 1; i++) {
    currentHandle = await currentHandle.getDirectoryHandle(parts[i])
  }

  await currentHandle.removeEntry(parts[parts.length - 1])
}

// List all files in media folder
export async function listMediaFiles(
  handle: FileSystemDirectoryHandle
): Promise<string[]> {
  const mediaHandle = await handle.getDirectoryHandle(MEDIA_FOLDER)
  const files: string[] = []

  // Cast to any to access async iterator (TypeScript lib.dom may not have it typed)
  const entries = (mediaHandle as any).values() as AsyncIterableIterator<FileSystemHandle>
  for await (const entry of entries) {
    if (entry.kind === 'file') {
      files.push(entry.name)
    }
  }

  return files
}

// Helper to generate IDs
function generateId(): string {
  return Math.random().toString(36).substring(2, 9)
}

// Auto-save debouncer
let saveTimeout: ReturnType<typeof setTimeout> | null = null

export function scheduleAutoSave(
  handle: FileSystemDirectoryHandle,
  project: Project,
  delay = 2000
): void {
  if (saveTimeout) {
    clearTimeout(saveTimeout)
  }

  saveTimeout = setTimeout(async () => {
    try {
      await saveProject(handle, project)
      console.log('[AutoSave] Project saved')
    } catch (e) {
      console.error('[AutoSave] Failed to save project:', e)
    }
  }, delay)
}

export function cancelAutoSave(): void {
  if (saveTimeout) {
    clearTimeout(saveTimeout)
    saveTimeout = null
  }
}
