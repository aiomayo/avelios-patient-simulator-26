import { getCase } from '~engine/domain/case'
import { reviewVitals } from '~engine/domain/instruments'
import { type VitalReview, VitalsReviewRequestSchema } from '~engine/schemas/instrument'

export default defineEventHandler(async (event): Promise<VitalReview[]> => {
  const patientCase = getCase(getRouterParam(event, 'id'))
  if (!patientCase) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown case' })
  }

  const { measured } = await readValidatedBody(event, VitalsReviewRequestSchema.parse)
  return reviewVitals(patientCase, measured)
})
