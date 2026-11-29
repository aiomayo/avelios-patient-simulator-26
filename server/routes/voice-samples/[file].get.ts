import { VoiceSampleFileSchema } from '~engine/schemas/case'

export default defineEventHandler(async (event) => {
  const file = VoiceSampleFileSchema.safeParse(getRouterParam(event, 'file'))
  const bytes = file.success ? await voiceSampleStorage().getItemRaw<Uint8Array>(file.data) : null
  if (!bytes) throw createError({ statusCode: 404, message: 'Unknown voice sample' })

  setResponseHeaders(event, {
    'content-type': 'audio/wav',
    'cache-control': 'public, max-age=31536000, immutable',
  })
  return bytes
})
