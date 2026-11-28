import { describe, expect, it } from 'vitest'
import {
  listSpeachesModels,
  resolveTtsVoice,
  resolveTurnHandling,
  resolveVoiceConfig,
} from '~engine/domain/voice'

const fastVoices = {
  female: { model: 'speaches-ai/piper-en_US-hfc_female-medium', voice: 'hfc_female' },
  male: { model: 'speaches-ai/piper-en_US-hfc_male-medium', voice: 'hfc_male' },
}

describe('resolveVoiceConfig', () => {
  it('uses local ollama and speaches defaults when nothing is set', () => {
    expect(resolveVoiceConfig({})).toEqual({
      llm: {
        provider: 'ollama',
        baseURL: 'http://localhost:11434/v1',
        model: 'vip-patient',
        maxReplyTokens: 150,
      },
      stt: {
        provider: 'speaches',
        baseURL: 'http://localhost:8000/v1',
        model: 'Systran/faster-whisper-base.en',
        language: 'en',
      },
      tts: {
        provider: 'speaches',
        baseURL: 'http://localhost:8000/v1',
        custom: null,
        voices: fastVoices,
      },
      avatarControl: false,
    })
  })

  it('treats empty values from .env as unset and trims trailing slashes', () => {
    const config = resolveVoiceConfig({
      LLM_PROVIDER: '',
      OLLAMA_MODEL: ' ',
      TTS_MODEL: '',
      STT_PROVIDER: '',
      SPEACHES_URL: 'http://speaches:8000/',
    })
    expect(config.llm).toMatchObject({
      provider: 'ollama',
      baseURL: 'http://localhost:11434/v1',
      model: 'vip-patient',
    })
    expect(config.stt).toMatchObject({ provider: 'speaches', baseURL: 'http://speaches:8000/v1' })
    expect(config.tts).toMatchObject({ custom: null })
  })

  it('selects anthropic when requested with a key', () => {
    const config = resolveVoiceConfig({
      LLM_PROVIDER: 'Anthropic',
      ANTHROPIC_API_KEY: 'key',
      ANTHROPIC_MODEL: 'claude-haiku-5-5',
    })
    expect(config.llm).toEqual({
      provider: 'anthropic',
      apiKey: 'key',
      model: 'claude-haiku-5-5',
      maxReplyTokens: 400,
      effort: 'low',
    })
  })

  it('enables avatar control by default only for anthropic', () => {
    const anthropic = { LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'key' }
    expect(resolveVoiceConfig({}).avatarControl).toBe(false)
    expect(resolveVoiceConfig(anthropic).avatarControl).toBe(true)
    expect(resolveVoiceConfig({ ...anthropic, AVATAR_CONTROL: '' }).avatarControl).toBe(true)
    expect(resolveVoiceConfig({ ...anthropic, AVATAR_CONTROL: 'Auto' }).avatarControl).toBe(true)
  })

  it('lets AVATAR_CONTROL override the default', () => {
    const anthropic = { LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'key' }
    expect(resolveVoiceConfig({ ...anthropic, AVATAR_CONTROL: 'off' }).avatarControl).toBe(false)
    expect(resolveVoiceConfig({ ...anthropic, AVATAR_CONTROL: '0' }).avatarControl).toBe(false)
    expect(resolveVoiceConfig({ AVATAR_CONTROL: 'on' }).avatarControl).toBe(true)
    expect(resolveVoiceConfig({ AVATAR_CONTROL: 'TRUE' }).avatarControl).toBe(true)
    expect(() => resolveVoiceConfig({ AVATAR_CONTROL: 'maybe' })).toThrow()
  })

  it('rejects anthropic without a key and unknown providers', () => {
    expect(() => resolveVoiceConfig({ LLM_PROVIDER: 'anthropic' })).toThrow(/ANTHROPIC_API_KEY/)
    expect(() => resolveVoiceConfig({ LLM_PROVIDER: 'openai' })).toThrow()
  })

  it('selects hosted streaming transcription when requested', () => {
    expect(resolveVoiceConfig({ STT_PROVIDER: 'LiveKit' }).stt).toEqual({
      provider: 'livekit',
      model: 'deepgram/nova-3-medical',
      language: 'en',
    })
    expect(
      resolveVoiceConfig({ STT_PROVIDER: 'livekit', LIVEKIT_STT_MODEL: 'deepgram/nova-3' }).stt,
    ).toMatchObject({ model: 'deepgram/nova-3' })
    expect(() => resolveVoiceConfig({ STT_PROVIDER: 'whisper' })).toThrow()
  })

  it('selects the hosted expressive voice when requested', () => {
    expect(resolveVoiceConfig({ TTS_PROVIDER: 'LiveKit' }).tts).toEqual({
      provider: 'livekit',
      model: 'xai/tts-1',
      voices: { female: 'eve', male: 'leo' },
    })
    expect(
      resolveVoiceConfig({ TTS_PROVIDER: 'livekit', LIVEKIT_TTS_MODEL: 'inworld/inworld-tts-2' })
        .tts,
    ).toMatchObject({ model: 'inworld/inworld-tts-2' })
    expect(() => resolveVoiceConfig({ TTS_PROVIDER: 'elevenlabs' })).toThrow()
  })

  it('keeps a custom local speech model selectable', () => {
    const config = resolveVoiceConfig({ TTS_MODEL: 'speaches-ai/Kokoro-82M-v1.0-ONNX' })
    expect(config.tts).toMatchObject({
      custom: { model: 'speaches-ai/Kokoro-82M-v1.0-ONNX', voice: 'af_heart' },
    })
  })

  it('rejects an invalid url', () => {
    expect(() => resolveVoiceConfig({ OLLAMA_URL: 'not a url' })).toThrow()
  })
})

describe('resolveTtsVoice', () => {
  const male = { sex: 'male', voice: 'am_michael' } as const

  it('picks the fast local voice by sex and defaults to female', () => {
    const { tts } = resolveVoiceConfig({})
    expect(resolveTtsVoice(tts, male)).toEqual(fastVoices.male)
    expect(resolveTtsVoice(tts)).toEqual(fastVoices.female)
  })

  it('uses the case voice with a custom local model', () => {
    const { tts } = resolveVoiceConfig({ TTS_MODEL: 'kokoro', TTS_VOICE: 'af_sky' })
    expect(resolveTtsVoice(tts, male)).toEqual({ model: 'kokoro', voice: 'am_michael' })
    expect(resolveTtsVoice(tts)).toEqual({ model: 'kokoro', voice: 'af_sky' })
  })

  it('picks the hosted voice by sex', () => {
    const { tts } = resolveVoiceConfig({ TTS_PROVIDER: 'livekit' })
    expect(resolveTtsVoice(tts, male)).toEqual({ model: 'xai/tts-1', voice: 'leo' })
  })
})

describe('listSpeachesModels', () => {
  it('lists the transcription model and both fast voices by default', () => {
    expect(listSpeachesModels(resolveVoiceConfig({}))).toEqual([
      'Systran/faster-whisper-base.en',
      fastVoices.female.model,
      fastVoices.male.model,
    ])
  })

  it('lists nothing when speech runs hosted', () => {
    const config = resolveVoiceConfig({ STT_PROVIDER: 'livekit', TTS_PROVIDER: 'livekit' })
    expect(listSpeachesModels(config)).toEqual([])
  })
})

describe('resolveTurnHandling', () => {
  it('pins the turn detector and interruption mode so dev and start behave alike', () => {
    expect(resolveTurnHandling(resolveVoiceConfig({}))).toEqual({
      turnDetector: { version: 'v1', localFallback: true },
      endpointing: { mode: 'fixed', minDelay: 300, maxDelay: 2000 },
      interruption: {
        enabled: true,
        mode: 'adaptive',
        minDuration: 500,
        falseInterruptionTimeout: 2000,
        resumeFalseInterruption: true,
      },
      preemptiveGeneration: { enabled: true, preemptiveTts: false },
    })
  })

  it('synthesizes speech ahead of time only with hosted speech', () => {
    const config = resolveVoiceConfig({ TTS_PROVIDER: 'livekit' })
    expect(resolveTurnHandling(config).preemptiveGeneration.preemptiveTts).toBe(true)
  })
})
