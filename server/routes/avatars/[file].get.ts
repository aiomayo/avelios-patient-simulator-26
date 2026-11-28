import { AvatarModelSchema } from '~engine/schemas/avatar'

export default defineEventHandler(async (event) => {
  const file = AvatarModelSchema.safeParse(getRouterParam(event, 'file'))
  const bytes = file.success ? await avatarStorage().getItemRaw<Uint8Array>(file.data) : null
  if (!bytes) throw createError({ statusCode: 404, message: 'Unknown avatar' })

  setResponseHeaders(event, {
    'content-type': 'model/gltf-binary',
    'cache-control': 'public, max-age=31536000, immutable',
  })
  return bytes
})
