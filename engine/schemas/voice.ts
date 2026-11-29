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

export const SpeechEnvSchema = z.object({
  SPEECH_SERVER: provider(['auto', 'mlx', 'speaches'], 'auto'),
  SPEACHES_URL: url(VOICE_DEFAULTS.speachesUrl),
  SPEACHES_STT_MODEL: text(VOICE_DEFAULTS.speachesSttModel),
  SPEACHES_TTS_MODEL: text(VOICE_DEFAULTS.speachesTtsModel),
  MLX_URL: url(VOICE_DEFAULTS.mlxUrl),
  MLX_TTS_MODEL: text(VOICE_DEFAULTS.mlxTtsModel),
  MLX_TTS_STREAM: toggle(),
  MLX_STT_MODEL: text(VOICE_DEFAULTS.mlxSttModel),
})

export const VoiceEnvSchema = SpeechEnvSchema.extend({
  LLM_PROVIDER: provider(['anthropic', 'ollama'], VOICE_DEFAULTS.llmProvider),
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  ANTHROPIC_MODEL: text(VOICE_DEFAULTS.anthropicModel),
  OLLAMA_URL: url(VOICE_DEFAULTS.ollamaUrl),
  OLLAMA_MODEL: text(VOICE_DEFAULTS.ollamaModel),
  AVATAR_CONTROL: toggle(),
  CAMERA_CONTROL: toggle(),
}).refine((env) => env.LLM_PROVIDER !== 'anthropic' || Boolean(env.ANTHROPIC_API_KEY), {
  error: 'ANTHROPIC_API_KEY is required unless LLM_PROVIDER is ollama',
  path: ['ANTHROPIC_API_KEY'],
})

export type SpeechEnv = z.infer<typeof SpeechEnvSchema>
export type VoiceEnv = z.infer<typeof VoiceEnvSchema>
