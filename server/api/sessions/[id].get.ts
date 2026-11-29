import { getDatabase } from '~database/client'
import { findSession } from '~database/sessions'
import type { SessionRecord } from '~engine/schemas/session'

export default defineEventHandler((event): SessionRecord => {
  const session = findSession(getDatabase(), getRouterParam(event, 'id') ?? '')
  if (!session) throw createError({ statusCode: 404, statusMessage: 'Unknown session' })
  return session
})
