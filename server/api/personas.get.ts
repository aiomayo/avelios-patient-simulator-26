import { getDatabase } from '~database/client'
import { listPersonas } from '~database/personas'
import type { PatientCase } from '~engine/schemas/case'

export default defineEventHandler((): PatientCase[] => listPersonas(getDatabase()))
