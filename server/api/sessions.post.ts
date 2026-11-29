import { getDatabase } from '~database/client'
import { createSession } from '~database/sessions'
import { type SessionRecord, SessionDraftSchema } from '~engine/schemas/session'

export default defineEventHandler(async (event): Promise<SessionRecord> => {
  const draft = await readValidatedBody(event, SessionDraftSchema.parse)
  setResponseStatus(event, 201)
  return createSession(getDatabase(), draft)
})
