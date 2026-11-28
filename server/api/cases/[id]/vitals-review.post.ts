import { reviewVitals } from '~engine/domain/instruments'
import { type VitalReview, VitalsReviewRequestSchema } from '~engine/schemas/instrument'

export default defineEventHandler(async (event): Promise<VitalReview[]> => {
  const patientCase = requirePersona(event)
  const { measured } = await readValidatedBody(event, VitalsReviewRequestSchema.parse)
  return reviewVitals(patientCase, measured)
})
