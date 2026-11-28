import { resolve } from 'node:path'

export function avatarFilesDirectory(): string {
  return resolve(process.env.STATIC_FILES_DIR?.trim() || '.data/static', 'avatars')
}

export function avatarModelUrl(fileName: string): string {
  return `/static/avatars/${encodeURIComponent(fileName)}`
}
