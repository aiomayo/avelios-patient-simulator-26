import { getCase } from '~engine/domain/case'
import { takeReading } from '~engine/domain/instruments'
import { MeasureRequestSchema, type Reading } from '~engine/schemas/instrument'

export default defineEventHandler(async (event): Promise<Reading> => {
  const patientCase = getCase(getRouterParam(event, 'id'))
  if (!patientCase) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown case' })
  }

  const { instrument } = await readValidatedBody(event, MeasureRequestSchema.parse)
  const reading = takeReading(patientCase, instrument)
  if (!reading) {
    throw createError({ statusCode: 404, statusMessage: 'No reading for this instrument' })
  }
  return reading
})
