import { randomUUID } from 'node:crypto'
import { VOICE_SAMPLE } from '~engine/config/voiceSample'
import { checkVoiceSample, voiceSampleSizeProblem } from '~engine/domain/voiceSample'
import type { VoiceSampleUpload } from '~engine/schemas/case'

export default defineEventHandler(async (event): Promise<VoiceSampleUpload> => {
  const declared = Number(getRequestHeader(event, 'content-length'))
  const tooBig = Number.isFinite(declared) && declared > 0 ? voiceSampleSizeProblem(declared) : null
  if (tooBig) throw createError({ statusCode: 413, message: tooBig })

  const body = await readRawBody(event, false)
  const bytes = body
    ? new Uint8Array(body.buffer, body.byteOffset, body.byteLength)
    : new Uint8Array()
  const checked = checkVoiceSample(bytes)
  if (!checked.ok) throw createError({ statusCode: 422, message: checked.problem })

  const voiceSample = `${randomUUID()}${VOICE_SAMPLE.extension}`
  await voiceSampleStorage().setItemRaw(voiceSample, bytes)
  return { voiceSample }
})
