import type { H3Event } from 'h3'
import { getDatabase } from '~database/client'
import { findPersona } from '~database/personas'
import type { PatientCase } from '~engine/schemas/case'

export function requirePersona(event: H3Event): PatientCase {
  const persona = findPersona(getDatabase(), getRouterParam(event, 'id') ?? '')
  if (!persona) throw createError({ statusCode: 404, statusMessage: 'Unknown case' })
  return persona
}

export const PERSONA_UNCONFIGURED =
  'Writing patient files is not configured. Set ANTHROPIC_API_KEY in .env.'

export const PERSONA_TASK = {
  busy: 'Claude is busy. Try again in a minute.',
  failed: 'The patient file could not be written. Try again or rephrase the request.',
}
