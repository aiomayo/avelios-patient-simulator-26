import { copyFile, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { AVATAR_MODEL_FILE_NAME } from '../shared/schemas/patient'

export async function copySeedAvatarModels(
  source: string,
  destination: string,
  required: string[],
): Promise<string[]> {
  const entries = await readdir(source, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return []
      throw error
    },
  )
  const modelFiles = entries
    .filter((entry) => entry.isFile() && AVATAR_MODEL_FILE_NAME.test(entry.name))
    .map((entry) => entry.name)
    .sort()

  const missing = [...new Set(required)].filter((fileName) => !modelFiles.includes(fileName))
  if (missing.length > 0) {
    throw new Error(
      `Missing avatar models in public/avatars: ${missing.join(', ')}. Run pnpm avatars first.`,
    )
  }
  if (modelFiles.length === 0) return []

  await mkdir(destination, { recursive: true })
  const staging = await mkdtemp(join(destination, '.seed-'))
  try {
    for (const fileName of modelFiles) {
      await copyFile(join(source, fileName), join(staging, fileName))
    }
    for (const fileName of modelFiles) {
      // A request sees either the previous file or the complete replacement.
      await rename(join(staging, fileName), join(destination, fileName))
    }
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
  return modelFiles
}
