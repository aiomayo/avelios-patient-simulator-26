import { listCaseSummaries } from '~engine/domain/case'
import type { CaseSummary } from '~engine/schemas/case'

export default defineEventHandler((): CaseSummary[] => listCaseSummaries())
