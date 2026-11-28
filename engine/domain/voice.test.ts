import { describe, expect, it } from 'vitest'
import { resolveSpeechConfig, resolveTurnHandling, resolveVoiceConfig } from '~engine/domain/voice'

const key = { ANTHROPIC_API_KEY: 'key' }
const ollama = { LLM_PROVIDER: 'ollama' }

const speech = {
  stt: {
    baseURL: 'http://localhost:8001/v1',
    model: 'mlx-community/nemotron-3.5-asr-streaming-0.6b-8bit',
    language: 'en',
    streaming: true,
  },
  tts: {
    baseURL: 'http://localhost:8001/v1',
    model: 'mlx-community/chatterbox-turbo-4bit',
    voice: 'default',
    streaming: true,
  },
}

describe('resolveVoiceConfig', () => {
  it('uses anthropic and the mlx speech models when only the key is set', () => {
    expect(resolveVoiceConfig(key)).toEqual({
      ...speech,
      llm: {
        provider: 'anthropic',
        apiKey: 'key',
        model: 'claude-haiku-5-5',
        maxReplyTokens: 400,
        effort: 'low',
      },
      avatarControl: true,
    })
  })

  it('treats empty values from .env as unset and trims trailing slashes', () => {
    const config = resolveVoiceConfig({
      ...key,
      LLM_PROVIDER: '',
      ANTHROPIC_MODEL: ' ',
      MLX_STT_MODEL: '',
      MLX_URL: 'http://mac:9000/',
    })
    expect(config.llm).toMatchObject({ provider: 'anthropic', model: 'claude-haiku-5-5' })
    expect(config.stt).toMatchObject({ baseURL: 'http://mac:9000/v1', model: speech.stt.model })
    expect(config.tts).toMatchObject({ baseURL: 'http://mac:9000/v1' })
  })

  it('selects local ollama when requested, without a key', () => {
    expect(resolveVoiceConfig({ LLM_PROVIDER: 'Ollama', OLLAMA_MODEL: ' ' }).llm).toEqual({
      provider: 'ollama',
      baseURL: 'http://localhost:11434/v1',
      model: 'vip-patient',
      maxReplyTokens: 150,
    })
  })

  it('enables avatar control by default only for anthropic', () => {
    expect(resolveVoiceConfig(ollama).avatarControl).toBe(false)
    expect(resolveVoiceConfig(key).avatarControl).toBe(true)
    expect(resolveVoiceConfig({ ...key, AVATAR_CONTROL: '' }).avatarControl).toBe(true)
    expect(resolveVoiceConfig({ ...key, AVATAR_CONTROL: 'Auto' }).avatarControl).toBe(true)
  })

  it('lets AVATAR_CONTROL override the default', () => {
    expect(resolveVoiceConfig({ ...key, AVATAR_CONTROL: 'off' }).avatarControl).toBe(false)
    expect(resolveVoiceConfig({ ...key, AVATAR_CONTROL: '0' }).avatarControl).toBe(false)
    expect(resolveVoiceConfig({ ...ollama, AVATAR_CONTROL: 'on' }).avatarControl).toBe(true)
    expect(resolveVoiceConfig({ ...ollama, AVATAR_CONTROL: 'TRUE' }).avatarControl).toBe(true)
    expect(() => resolveVoiceConfig({ ...key, AVATAR_CONTROL: 'maybe' })).toThrow()
  })

  it('rejects anthropic without a key and unknown providers', () => {
    expect(() => resolveVoiceConfig({})).toThrow(/ANTHROPIC_API_KEY/)
    expect(() => resolveVoiceConfig({ ...key, LLM_PROVIDER: 'openai' })).toThrow()
  })

  it('rejects an invalid url', () => {
    expect(() => resolveVoiceConfig({ ...key, MLX_URL: 'not a url' })).toThrow()
    expect(() => resolveVoiceConfig({ ...ollama, OLLAMA_URL: 'not a url' })).toThrow()
  })
})

describe('resolveSpeechConfig', () => {
  it('needs no language model settings', () => {
    expect(resolveSpeechConfig({})).toEqual(speech)
  })

  it('takes other speech models', () => {
    expect(resolveSpeechConfig({ MLX_TTS_MODEL: 'x/y' }).tts).toMatchObject({ model: 'x/y' })
  })

  it('uploads whole questions to models that cannot stream', () => {
    const { stt } = resolveSpeechConfig({
      MLX_STT_MODEL: 'mlx-community/whisper-large-v3-turbo-q4',
    })
    expect(stt).toMatchObject({ streaming: false })
  })

  it('synthesizes whole sentences when streaming is switched off', () => {
    expect(resolveSpeechConfig({ MLX_TTS_STREAM: 'off' }).tts.streaming).toBe(false)
    expect(resolveSpeechConfig({ MLX_TTS_STREAM: 'on' }).tts.streaming).toBe(true)
  })
})

describe('resolveTurnHandling', () => {
  it('pins the turn detector and interruption mode so dev and start behave alike', () => {
    expect(resolveTurnHandling()).toEqual({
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
})
