import { z } from 'zod'
import { VOICE_DEFAULTS } from '../config/voice'

const text = (fallback: string) =>
  z
    .string()
    .trim()
    .transform((value) => value || fallback)
    .default(fallback)

const provider = <const T extends readonly [string, ...string[]]>(values: T, fallback: T[number]) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .transform((value) => value || fallback)
    .pipe(z.enum(values))
    .default(fallback)

const toggle = () =>
  z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((value) => (value === undefined || value === '' ? 'auto' : value))
    .pipe(
      z.enum(['auto', 'on', 'off', 'true', 'false', '1', '0']).transform((value) => {
        if (value === 'auto') return undefined
        return value === 'on' || value === 'true' || value === '1'
      }),
    )

const url = (fallback: string) =>
  text(fallback).pipe(z.url().transform((value) => value.replace(/\/+$/, '')))

export const VoiceEnvSchema = z
  .object({
    LLM_PROVIDER: provider(['ollama', 'anthropic'], VOICE_DEFAULTS.llmProvider),
    OLLAMA_URL: url(VOICE_DEFAULTS.ollamaUrl),
    OLLAMA_MODEL: text(VOICE_DEFAULTS.ollamaModel),
    ANTHROPIC_API_KEY: z.string().trim().optional(),
    ANTHROPIC_MODEL: text(VOICE_DEFAULTS.anthropicModel),
    SPEACHES_URL: url(VOICE_DEFAULTS.speachesUrl),
    STT_PROVIDER: provider(['speaches', 'livekit'], VOICE_DEFAULTS.sttProvider),
    STT_MODEL: text(VOICE_DEFAULTS.sttModel),
    LIVEKIT_STT_MODEL: text(VOICE_DEFAULTS.hostedSttModel),
    TTS_MODEL: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined),
    TTS_VOICE: text(VOICE_DEFAULTS.ttsVoice),
    TTS_PROVIDER: provider(['speaches', 'livekit'], VOICE_DEFAULTS.ttsProvider),
    LIVEKIT_TTS_MODEL: text(VOICE_DEFAULTS.expressiveTtsModel),
    AVATAR_CONTROL: toggle(),
  })
  .refine((env) => env.LLM_PROVIDER !== 'anthropic' || Boolean(env.ANTHROPIC_API_KEY), {
    error: 'ANTHROPIC_API_KEY is required when LLM_PROVIDER is anthropic',
    path: ['ANTHROPIC_API_KEY'],
  })

export type VoiceEnv = z.infer<typeof VoiceEnvSchema>
