import { getDataSource } from '../database/data-source'
import { listPatients } from '../database/patients'

export default defineEventHandler(async () => listPatients(await getDataSource()))
