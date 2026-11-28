import { listCases } from '~engine/domain/persona'
import type { PatientCase } from '~engine/schemas/case'

export default defineEventHandler((): PatientCase[] => listCases())
