import { getDatabase } from '~database/client'
import { listPersonas } from '~database/personas'
import { toCaseSummary } from '~engine/domain/case'
import type { CaseSummary } from '~engine/schemas/case'

export default defineEventHandler((): CaseSummary[] =>
  listPersonas(getDatabase()).map(toCaseSummary),
)
