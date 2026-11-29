import { getDatabase } from '~database/client'
import { listMedications } from '~database/medications'
import type { Medication } from '~engine/schemas/medication'

export default defineEventHandler((): Medication[] => listMedications(getDatabase()))
