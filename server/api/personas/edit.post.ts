import { PERSONA_GENERATION } from '~engine/config/personaDraft'
import { buildPersonaEditPrompt } from '~engine/domain/personaDraft'
import {
  type PersonaEdit,
  PersonaEditRequestSchema,
  PersonaEditSchema,
} from '~engine/schemas/personaDraft'

export default defineEventHandler(async (event): Promise<PersonaEdit> => {
  const { instruction, draft } = await readValidatedBody(event, PersonaEditRequestSchema.parse)
  const claude = requireClaude(PERSONA_UNCONFIGURED)
  const prompt = buildPersonaEditPrompt(draft, instruction)
  return parseWithClaude(claude, prompt, PersonaEditSchema, PERSONA_TASK, PERSONA_GENERATION.effort)
})
