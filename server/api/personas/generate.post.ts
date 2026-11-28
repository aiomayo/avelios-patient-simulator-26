import { getDatabase } from '~database/client'
import { listPersonas } from '~database/personas'
import { PERSONA_GENERATION } from '~engine/config/personaDraft'
import {
  buildPersonaCreatePrompt,
  buildPersonaPlanPrompt,
  newPersonas,
  planBriefs,
} from '~engine/domain/personaDraft'
import {
  type GeneratedPersonas,
  GeneratedPersonaSchema,
  PersonaCreateRequestSchema,
  PersonaPlanSchema,
} from '~engine/schemas/personaDraft'

export default defineEventHandler(async (event): Promise<GeneratedPersonas> => {
  const { instruction } = await readValidatedBody(event, PersonaCreateRequestSchema.parse)
  const claude = requireClaude(PERSONA_UNCONFIGURED)
  const existing = listPersonas(getDatabase())

  const plan = await parseWithClaude(
    claude,
    buildPersonaPlanPrompt(instruction, existing),
    PersonaPlanSchema,
    PERSONA_TASK,
    PERSONA_GENERATION.planEffort,
  )
  const briefs = planBriefs(plan.briefs, instruction)

  const results = await Promise.allSettled(
    briefs.map((brief) =>
      parseWithClaude(
        claude,
        buildPersonaCreatePrompt(brief, briefs, existing),
        GeneratedPersonaSchema,
        PERSONA_TASK,
        PERSONA_GENERATION.effort,
      ),
    ),
  )

  const written = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  if (written.length === 0) {
    const first = results.find((result) => result.status === 'rejected')
    throw first?.reason ?? createError({ statusCode: 502, statusMessage: PERSONA_TASK.failed })
  }

  return {
    personas: newPersonas(
      written,
      existing.map((persona) => persona.id),
    ),
    failed: results.length - written.length,
  }
})
