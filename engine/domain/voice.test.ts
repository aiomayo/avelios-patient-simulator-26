import { describe, expect, it } from 'vitest'
import { resolveVoiceConfig } from '~engine/domain/voice'

describe('resolveVoiceConfig', () => {
  it('uses local ollama and speaches defaults when nothing is set', () => {
    expect(resolveVoiceConfig({})).toEqual({
      llm: { provider: 'ollama', baseURL: 'http://localhost:11434/v1', model: 'llama3.2:1b' },
      stt: {
        baseURL: 'http://localhost:8000/v1',
        model: 'Systran/faster-whisper-base.en',
        language: 'en',
      },
      tts: {
        baseURL: 'http://localhost:8000/v1',
        model: 'speaches-ai/Kokoro-82M-v1.0-ONNX',
        voice: 'af_heart',
      },
    })
  })

  it('treats empty values from .env as unset and trims trailing slashes', () => {
    const config = resolveVoiceConfig({
      LLM_PROVIDER: '',
      OLLAMA_MODEL: ' ',
      SPEACHES_URL: 'http://speaches:8000/',
    })
    expect(config.llm).toEqual({
      provider: 'ollama',
      baseURL: 'http://localhost:11434/v1',
      model: 'llama3.2:1b',
    })
    expect(config.stt.baseURL).toBe('http://speaches:8000/v1')
  })

  it('selects anthropic when requested with a key', () => {
    const config = resolveVoiceConfig({
      LLM_PROVIDER: 'Anthropic',
      ANTHROPIC_API_KEY: 'key',
      ANTHROPIC_MODEL: 'claude-haiku-5-5',
    })
    expect(config.llm).toEqual({ provider: 'anthropic', apiKey: 'key', model: 'claude-haiku-5-5' })
  })

  it('rejects anthropic without a key and unknown providers', () => {
    expect(() => resolveVoiceConfig({ LLM_PROVIDER: 'anthropic' })).toThrow(/ANTHROPIC_API_KEY/)
    expect(() => resolveVoiceConfig({ LLM_PROVIDER: 'openai' })).toThrow()
  })

  it('rejects an invalid url', () => {
    expect(() => resolveVoiceConfig({ OLLAMA_URL: 'not a url' })).toThrow()
  })
})
