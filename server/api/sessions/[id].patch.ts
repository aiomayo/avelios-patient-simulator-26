import { getDatabase } from '~database/client'
import { updateSession } from '~database/sessions'
import { SessionUpdateSchema } from '~engine/schemas/session'

export default defineEventHandler(async (event) => {
  const update = await readValidatedBody(event, SessionUpdateSchema.parse)
  if (!updateSession(getDatabase(), getRouterParam(event, 'id') ?? '', update)) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown session' })
  }
  setResponseStatus(event, 204)
  return null
})
