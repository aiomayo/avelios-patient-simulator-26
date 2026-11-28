import { getDatabase } from '~database/client'
import { removePersona } from '~database/personas'

export default defineEventHandler((event) => {
  if (!removePersona(getDatabase(), getRouterParam(event, 'id') ?? '')) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown case' })
  }
  setResponseStatus(event, 204)
  return null
})
