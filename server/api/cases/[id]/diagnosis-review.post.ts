import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { getCase } from '~engine/domain/case'
import { resolveDebriefConfig } from '~engine/domain/debrief'
import {
  buildDiagnosisPrompt,
  buildDiagnosisReport,
  type DiagnosisReport,
} from '~engine/domain/diagnosis'
import { DiagnosisEvaluationSchema, DiagnosisReviewRequestSchema } from '~engine/schemas/diagnosis'

export default defineEventHandler(async (event): Promise<DiagnosisReport> => {
  const patientCase = getCase(getRouterParam(event, 'id'))
  if (!patientCase) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown case' })
  }

  const { answer, transcript, measured } = await readValidatedBody(
    event,
    DiagnosisReviewRequestSchema.parse,
  )

  const { apiKey, model } = resolveDebriefConfig(process.env)
  if (!apiKey) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Diagnosis review is not configured. Set ANTHROPIC_API_KEY in .env.',
    })
  }

  const prompt = buildDiagnosisPrompt(patientCase, answer, transcript, measured)
  const client = new Anthropic({ apiKey })

  let response
  try {
    response = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.user }],
      output_config: {
        effort: 'medium',
        format: betaZodOutputFormat(DiagnosisEvaluationSchema),
      },
    })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      throw createError({
        statusCode: 429,
        statusMessage: 'The reviewer is busy. Try again in a minute.',
      })
    }
    if (error instanceof Anthropic.AuthenticationError) {
      throw createError({
        statusCode: 503,
        statusMessage: 'ANTHROPIC_API_KEY was rejected. Check the key in .env.',
      })
    }
    if (error instanceof Anthropic.APIError) {
      throw createError({ statusCode: 502, statusMessage: 'The review could not be generated.' })
    }
    throw error
  }

  if (response.stop_reason === 'refusal' || !response.parsed_output) {
    throw createError({ statusCode: 502, statusMessage: 'The review could not be generated.' })
  }

  return buildDiagnosisReport(patientCase, answer, response.parsed_output)
})
