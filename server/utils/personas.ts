import type { H3Event } from 'h3'
import { getDatabase } from '~database/client'
import { findPersona } from '~database/personas'
import type { PatientCase } from '~engine/schemas/case'

export function requirePersona(event: H3Event): PatientCase {
  const persona = findPersona(getDatabase(), getRouterParam(event, 'id') ?? '')
  if (!persona) throw createError({ statusCode: 404, statusMessage: 'Unknown case' })
  return persona
}
