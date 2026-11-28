import { getDatabase } from '../../database/client'
import { findPatient } from '../../database/patients'

export default defineEventHandler(async (event) => {
  const patient = findPatient(await getDatabase(), getRouterParam(event, 'id') ?? '')
  if (!patient) throw createError({ statusCode: 404, statusMessage: 'Unknown patient' })
  return patient
})
