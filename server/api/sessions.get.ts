import { getDatabase } from '~database/client'
import { listSessions } from '~database/sessions'
import { SESSION_LIMITS } from '~engine/config/session'
import type { SessionSummary } from '~engine/schemas/session'

export default defineEventHandler((): SessionSummary[] =>
  listSessions(getDatabase(), SESSION_LIMITS.listed),
)
