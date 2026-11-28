import { randomUUID } from 'node:crypto'
import { avatarSizeProblem, checkAvatarModel } from '~engine/domain/avatarModel'
import type { AvatarUpload } from '~engine/schemas/avatar'

export default defineEventHandler(async (event): Promise<AvatarUpload> => {
  const declared = Number(getRequestHeader(event, 'content-length'))
  const tooBig = Number.isFinite(declared) && declared > 0 ? avatarSizeProblem(declared) : null
  if (tooBig) throw createError({ statusCode: 413, message: tooBig })

  const body = await readRawBody(event, false)
  const bytes = body
    ? new Uint8Array(body.buffer, body.byteOffset, body.byteLength)
    : new Uint8Array()
  const checked = checkAvatarModel(bytes)
  if (!checked.ok) throw createError({ statusCode: 422, message: checked.problem })

  const model = `${randomUUID()}.glb`
  await avatarStorage().setItemRaw(model, bytes)
  return { model, rig: checked.rig }
})
