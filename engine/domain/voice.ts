import { TURN_DEFAULTS, VOICE_DEFAULTS } from '../config/voice'
import { type SpeechEnv, SpeechEnvSchema, VoiceEnvSchema } from '../schemas/voice'

export type AnthropicEffort = 'low' | 'medium' | 'high'

export type LlmConfig =
  | {
      provider: 'anthropic'
      apiKey: string
      model: string
      maxReplyTokens: number
      effort: AnthropicEffort
    }
  | { provider: 'ollama'; baseURL: string; model: string; maxReplyTokens: number }

export interface SttConfig {
  baseURL: string
  model: string
  language: string
  streaming: boolean
}

export interface TtsConfig {
  baseURL: string
  model: string
  voice: string
  streaming: boolean
}

export interface SpeechConfig {
  stt: SttConfig
  tts: TtsConfig
}

export interface VoiceConfig extends SpeechConfig {
  llm: LlmConfig
  avatarControl: boolean
}

export interface TurnHandling {
  turnDetector: { version: 'v1' | 'v1-mini'; localFallback: boolean }
  endpointing: { mode: 'fixed'; minDelay: number; maxDelay: number }
  interruption: {
    enabled: boolean
    mode: 'adaptive' | 'vad'
    minDuration: number
    falseInterruptionTimeout: number
    resumeFalseInterruption: boolean
  }
  preemptiveGeneration: { enabled: boolean; preemptiveTts: boolean }
}

type Env = Record<string, string | undefined>

function toSpeechConfig(env: SpeechEnv): SpeechConfig {
  const baseURL = `${env.MLX_URL}/v1`
  return {
    stt: {
      baseURL,
      model: env.MLX_STT_MODEL,
      language: VOICE_DEFAULTS.language,
      streaming: VOICE_DEFAULTS.mlxStreamingSttPattern.test(env.MLX_STT_MODEL),
    },
    tts: {
      baseURL,
      model: env.MLX_TTS_MODEL,
      voice: VOICE_DEFAULTS.mlxVoice,
      streaming: env.MLX_TTS_STREAM ?? true,
    },
  }
}

export function resolveSpeechConfig(env: Env): SpeechConfig {
  return toSpeechConfig(SpeechEnvSchema.parse(env))
}

export function resolveVoiceConfig(env: Env): VoiceConfig {
  const parsed = VoiceEnvSchema.parse(env)
  const llm: LlmConfig =
    parsed.LLM_PROVIDER === 'ollama'
      ? {
          provider: 'ollama',
          baseURL: `${parsed.OLLAMA_URL}/v1`,
          model: parsed.OLLAMA_MODEL,
          maxReplyTokens: VOICE_DEFAULTS.maxReplyTokens,
        }
      : {
          provider: 'anthropic',
          apiKey: parsed.ANTHROPIC_API_KEY ?? '',
          model: parsed.ANTHROPIC_MODEL,
          maxReplyTokens: VOICE_DEFAULTS.anthropicReplyTokens,
          effort: VOICE_DEFAULTS.anthropicEffort,
        }

  return {
    ...toSpeechConfig(parsed),
    llm,
    avatarControl: parsed.AVATAR_CONTROL ?? llm.provider === 'anthropic',
  }
}

export function resolveTurnHandling(): TurnHandling {
  return {
    turnDetector: { version: VOICE_DEFAULTS.turnDetector, localFallback: true },
    endpointing: {
      mode: 'fixed',
      minDelay: TURN_DEFAULTS.minEndpointingDelayMs,
      maxDelay: TURN_DEFAULTS.maxEndpointingDelayMs,
    },
    interruption: {
      enabled: true,
      mode: 'adaptive',
      minDuration: TURN_DEFAULTS.minInterruptionMs,
      falseInterruptionTimeout: TURN_DEFAULTS.falseInterruptionTimeoutMs,
      resumeFalseInterruption: true,
    },
    preemptiveGeneration: { enabled: true, preemptiveTts: false },
  }
}
