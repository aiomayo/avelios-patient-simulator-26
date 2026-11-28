import { z } from 'zod'
import { VOICE_DEFAULTS } from '../config/voice'

const text = (fallback: string) =>
  z
    .string()
    .trim()
    .transform((value) => value || fallback)
    .default(fallback)

const url = (fallback: string) =>
  text(fallback).pipe(z.url().transform((value) => value.replace(/\/+$/, '')))

export const VoiceEnvSchema = z
  .object({
    LLM_PROVIDER: z
      .string()
      .trim()
      .toLowerCase()
      .transform((value) => value || VOICE_DEFAULTS.llmProvider)
      .pipe(z.enum(['ollama', 'anthropic']))
      .default(VOICE_DEFAULTS.llmProvider),
    OLLAMA_URL: url(VOICE_DEFAULTS.ollamaUrl),
    OLLAMA_MODEL: text(VOICE_DEFAULTS.ollamaModel),
    ANTHROPIC_API_KEY: z.string().trim().optional(),
    ANTHROPIC_MODEL: text(VOICE_DEFAULTS.anthropicModel),
    SPEACHES_URL: url(VOICE_DEFAULTS.speachesUrl),
    STT_MODEL: text(VOICE_DEFAULTS.sttModel),
    TTS_MODEL: text(VOICE_DEFAULTS.ttsModel),
    TTS_VOICE: text(VOICE_DEFAULTS.ttsVoice),
  })
  .refine((env) => env.LLM_PROVIDER !== 'anthropic' || Boolean(env.ANTHROPIC_API_KEY), {
    error: 'ANTHROPIC_API_KEY is required when LLM_PROVIDER is anthropic',
    path: ['ANTHROPIC_API_KEY'],
  })

export type VoiceEnv = z.infer<typeof VoiceEnvSchema>
