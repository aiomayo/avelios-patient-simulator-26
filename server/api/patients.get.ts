import { getDatabase } from '../database/client'
import { listPatients } from '../database/patients'

export default defineEventHandler(async () => listPatients(await getDatabase()))
