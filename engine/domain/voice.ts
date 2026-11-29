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

export type SpeechServer = 'mlx' | 'speaches'

export interface SpeechHost {
  platform: string
  arch: string
}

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
  caseVoices: boolean
  sampleRate: number
  streaming: boolean
  soundTags: boolean
}

export interface SpeechConfig {
  server: SpeechServer
  stt: SttConfig
  tts: TtsConfig
}

export interface VoiceConfig extends SpeechConfig {
  llm: LlmConfig
  avatarControl: boolean
  cameraControl: boolean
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

export function defaultSpeechServer(host?: SpeechHost): SpeechServer {
  if (!host) return 'mlx'
  return host.platform === 'darwin' && host.arch === 'arm64' ? 'mlx' : 'speaches'
}

function toSpeachesConfig(env: SpeechEnv): SpeechConfig {
  const baseURL = `${env.SPEACHES_URL}/v1`
  return {
    server: 'speaches',
    stt: {
      baseURL,
      model: env.SPEACHES_STT_MODEL,
      language: VOICE_DEFAULTS.language,
      streaming: false,
    },
    tts: {
      baseURL,
      model: env.SPEACHES_TTS_MODEL,
      voice: VOICE_DEFAULTS.speachesVoice,
      caseVoices: true,
      sampleRate: VOICE_DEFAULTS.speachesSampleRate,
      streaming: false,
      soundTags: false,
    },
  }
}

function toSpeechConfig(env: SpeechEnv, host?: SpeechHost): SpeechConfig {
  const server = env.SPEECH_SERVER === 'auto' ? defaultSpeechServer(host) : env.SPEECH_SERVER
  if (server === 'speaches') return toSpeachesConfig(env)

  const baseURL = `${env.MLX_URL}/v1`
  return {
    server: 'mlx',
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
      caseVoices: false,
      sampleRate: VOICE_DEFAULTS.mlxSampleRate,
      streaming: env.MLX_TTS_STREAM ?? false,
      soundTags: true,
    },
  }
}

export function resolveSpeechConfig(env: Env, host?: SpeechHost): SpeechConfig {
  return toSpeechConfig(SpeechEnvSchema.parse(env), host)
}

export function resolveTtsVoice(tts: TtsConfig, caseVoice?: string): string {
  return tts.caseVoices ? (caseVoice ?? tts.voice) : tts.voice
}

export function resolveVoiceConfig(env: Env, host?: SpeechHost): VoiceConfig {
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
    ...toSpeechConfig(parsed, host),
    llm,
    avatarControl: parsed.AVATAR_CONTROL ?? llm.provider === 'anthropic',
    cameraControl: llm.provider === 'anthropic' && (parsed.CAMERA_CONTROL ?? true),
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
