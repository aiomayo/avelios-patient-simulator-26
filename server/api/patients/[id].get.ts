import { getDataSource } from '../../database/data-source'
import { findPatient } from '../../database/patients'

export default defineEventHandler(async (event) => {
  const patient = await findPatient(await getDataSource(), getRouterParam(event, 'id') ?? '')
  if (!patient) throw createError({ statusCode: 404, statusMessage: 'Unknown patient' })
  return patient
})
