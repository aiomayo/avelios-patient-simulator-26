import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { z } from 'zod'
import { type DebriefPrompt, resolveDebriefConfig } from '~engine/domain/debrief'

export interface Claude {
  client: Anthropic
  model: string
}

export interface ClaudeTask {
  busy: string
  failed: string
}

export function requireClaude(unconfigured: string): Claude {
  const { apiKey, model } = resolveDebriefConfig(process.env)
  if (!apiKey) throw createError({ statusCode: 503, statusMessage: unconfigured })
  return { client: new Anthropic({ apiKey }), model }
}

export async function parseWithClaude<Schema extends z.ZodType>(
  claude: Claude,
  prompt: DebriefPrompt,
  schema: Schema,
  task: ClaudeTask,
  effort: 'low' | 'medium' | 'high' = 'medium',
): Promise<z.infer<Schema>> {
  let response
  try {
    response = await claude.client.beta.messages.parse({
      model: claude.model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.user }],
      output_config: { effort, format: betaZodOutputFormat(schema) },
    })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      throw createError({ statusCode: 429, statusMessage: task.busy })
    }
    if (error instanceof Anthropic.AuthenticationError) {
      throw createError({
        statusCode: 503,
        statusMessage: 'ANTHROPIC_API_KEY was rejected. Check the key in .env.',
      })
    }
    if (error instanceof Anthropic.APIError) {
      throw createError({ statusCode: 502, statusMessage: task.failed })
    }
    throw error
  }

  if (response.stop_reason === 'refusal' || !response.parsed_output) {
    throw createError({ statusCode: 502, statusMessage: task.failed })
  }
  return response.parsed_output
}
