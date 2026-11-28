import { constants } from 'node:fs'
import { lstat, open } from 'node:fs/promises'
import { join } from 'node:path'
import { AVATAR_MODEL_FILE_NAME } from '../../../../shared/schemas/patient'
import { avatarFilesDirectory } from '../../../files/avatars'

export default defineEventHandler(async (event) => {
  assertMethod(event, 'GET', true)
  const fileName = getRouterParam(event, 'file')
  if (!fileName || !AVATAR_MODEL_FILE_NAME.test(fileName)) throw createError({ statusCode: 404 })

  const path = join(avatarFilesDirectory(), fileName)
  const file = await openAvatar(path)
  if (!file) throw createError({ statusCode: 404 })

  let streaming = false
  try {
    const info = await file.stat()
    if (!info.isFile()) throw createError({ statusCode: 404 })

    setResponseHeaders(event, {
      'content-type': 'model/gltf-binary',
      'content-length': info.size,
      'x-content-type-options': 'nosniff',
    })
    if (event.method === 'HEAD') return send(event, null)

    const stream = file.createReadStream()
    event.node.res.once('close', () => stream.destroy())
    streaming = true
    return sendStream(event, stream)
  } finally {
    if (!streaming) await file.close()
  }
})

async function openAvatar(path: string) {
  try {
    if (!(await lstat(path)).isFile()) return undefined
    return await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT' || code === 'ENOTDIR' || code === 'ELOOP') return undefined
    throw error
  }
}
