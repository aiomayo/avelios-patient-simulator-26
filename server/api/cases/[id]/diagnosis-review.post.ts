import { buildDiagnosisPrompt, buildDiagnosisReport } from '~engine/domain/diagnosis'
import {
  DiagnosisEvaluationSchema,
  type DiagnosisReport,
  DiagnosisReviewRequestSchema,
} from '~engine/schemas/diagnosis'

export default defineEventHandler(async (event): Promise<DiagnosisReport> => {
  const patientCase = requirePersona(event)

  const { answer, transcript, measured } = await readValidatedBody(
    event,
    DiagnosisReviewRequestSchema.parse,
  )

  const claude = requireClaude('Diagnosis review is not configured. Set ANTHROPIC_API_KEY in .env.')
  const prompt = buildDiagnosisPrompt(patientCase, answer, transcript, measured)
  const evaluation = await parseWithClaude(claude, prompt, DiagnosisEvaluationSchema, {
    busy: 'The reviewer is busy. Try again in a minute.',
    failed: 'The review could not be generated.',
  })

  return buildDiagnosisReport(patientCase, answer, evaluation)
})
