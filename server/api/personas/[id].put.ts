import { getDatabase } from '~database/client'
import { savePersona } from '~database/personas'
import { type PatientCase, PatientCaseSchema } from '~engine/schemas/case'

export default defineEventHandler(async (event): Promise<PatientCase> => {
  const persona = await readValidatedBody(event, PatientCaseSchema.parse)
  if (persona.id !== getRouterParam(event, 'id')) {
    throw createError({ statusCode: 400, statusMessage: 'Body id does not match the URL' })
  }
  savePersona(getDatabase(), persona)
  return persona
})
