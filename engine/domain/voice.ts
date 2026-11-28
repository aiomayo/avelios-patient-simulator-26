import { TURN_DEFAULTS, VOICE_DEFAULTS } from '../config/voice'
import type { PatientCase } from '../schemas/case'
import { VoiceEnvSchema } from '../schemas/voice'

export type PatientSex = PatientCase['sex']

export interface SpeechVoice {
  model: string
  voice: string
}

export type LlmConfig =
  | { provider: 'ollama'; baseURL: string; model: string; maxReplyTokens: number }
  | {
      provider: 'anthropic'
      apiKey: string
      model: string
      maxReplyTokens: number
      effort: AnthropicEffort
    }

export type AnthropicEffort = 'low' | 'medium' | 'high'

export type SttConfig =
  | { provider: 'speaches'; baseURL: string; model: string; language: string }
  | { provider: 'livekit'; model: string; language: string }

export type TtsConfig =
  | {
      provider: 'speaches'
      baseURL: string
      custom: SpeechVoice | null
      voices: Record<PatientSex, SpeechVoice>
    }
  | { provider: 'livekit'; model: string; voices: Record<PatientSex, string> }

export interface VoiceConfig {
  llm: LlmConfig
  stt: SttConfig
  tts: TtsConfig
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

export function resolveVoiceConfig(env: Record<string, string | undefined>): VoiceConfig {
  const parsed = VoiceEnvSchema.parse(env)
  const speachesBaseURL = `${parsed.SPEACHES_URL}/v1`
  const llm: LlmConfig =
    parsed.LLM_PROVIDER === 'anthropic'
      ? {
          provider: 'anthropic',
          apiKey: parsed.ANTHROPIC_API_KEY ?? '',
          model: parsed.ANTHROPIC_MODEL,
          maxReplyTokens: VOICE_DEFAULTS.anthropicReplyTokens,
          effort: VOICE_DEFAULTS.anthropicEffort,
        }
      : {
          provider: 'ollama',
          baseURL: `${parsed.OLLAMA_URL}/v1`,
          model: parsed.OLLAMA_MODEL,
          maxReplyTokens: VOICE_DEFAULTS.maxReplyTokens,
        }

  const stt: SttConfig =
    parsed.STT_PROVIDER === 'livekit'
      ? { provider: 'livekit', model: parsed.LIVEKIT_STT_MODEL, language: VOICE_DEFAULTS.language }
      : {
          provider: 'speaches',
          baseURL: speachesBaseURL,
          model: parsed.STT_MODEL,
          language: VOICE_DEFAULTS.language,
        }

  const tts: TtsConfig =
    parsed.TTS_PROVIDER === 'livekit'
      ? {
          provider: 'livekit',
          model: parsed.LIVEKIT_TTS_MODEL,
          voices: VOICE_DEFAULTS.expressiveVoices,
        }
      : {
          provider: 'speaches',
          baseURL: speachesBaseURL,
          custom: parsed.TTS_MODEL ? { model: parsed.TTS_MODEL, voice: parsed.TTS_VOICE } : null,
          voices: VOICE_DEFAULTS.fastVoices,
        }

  const avatarControl = parsed.AVATAR_CONTROL ?? llm.provider === 'anthropic'

  return { llm, stt, tts, avatarControl }
}

type VoiceSource = Pick<PatientCase, 'sex' | 'voice'>

export function resolveTtsVoice(tts: TtsConfig, patientCase?: VoiceSource): SpeechVoice {
  const sex = patientCase?.sex ?? 'female'
  if (tts.provider === 'livekit') return { model: tts.model, voice: tts.voices[sex] }
  if (tts.custom) return { model: tts.custom.model, voice: patientCase?.voice ?? tts.custom.voice }
  return tts.voices[sex]
}

export function listSpeachesModels(config: VoiceConfig): string[] {
  const models: string[] = []
  if (config.stt.provider === 'speaches') models.push(config.stt.model)
  if (config.tts.provider === 'speaches') {
    if (config.tts.custom) models.push(config.tts.custom.model)
    else models.push(config.tts.voices.female.model, config.tts.voices.male.model)
  }
  return [...new Set(models)]
}

export function resolveTurnHandling(config: VoiceConfig): TurnHandling {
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
    preemptiveGeneration: { enabled: true, preemptiveTts: config.tts.provider === 'livekit' },
  }
}
