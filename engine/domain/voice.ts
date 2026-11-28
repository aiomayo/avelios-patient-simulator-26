import { VOICE_DEFAULTS } from '../config/voice'
import { VoiceEnvSchema } from '../schemas/voice'

export type LlmConfig =
  | { provider: 'ollama'; baseURL: string; model: string }
  | { provider: 'anthropic'; apiKey: string; model: string }

export interface VoiceConfig {
  llm: LlmConfig
  stt: { baseURL: string; model: string; language: string }
  tts: { baseURL: string; model: string; voice: string }
}

export function resolveVoiceConfig(env: Record<string, string | undefined>): VoiceConfig {
  const parsed = VoiceEnvSchema.parse(env)
  const speachesBaseURL = `${parsed.SPEACHES_URL}/v1`

  const llm: LlmConfig =
    parsed.LLM_PROVIDER === 'anthropic'
      ? {
          provider: 'anthropic',
          apiKey: parsed.ANTHROPIC_API_KEY ?? '',
          model: parsed.ANTHROPIC_MODEL,
        }
      : { provider: 'ollama', baseURL: `${parsed.OLLAMA_URL}/v1`, model: parsed.OLLAMA_MODEL }

  return {
    llm,
    stt: { baseURL: speachesBaseURL, model: parsed.STT_MODEL, language: VOICE_DEFAULTS.language },
    tts: { baseURL: speachesBaseURL, model: parsed.TTS_MODEL, voice: parsed.TTS_VOICE },
  }
}
