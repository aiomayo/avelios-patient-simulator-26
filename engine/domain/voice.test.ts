import { describe, expect, it } from 'vitest'
import {
  defaultSpeechServer,
  resolveSpeechConfig,
  resolveTtsSpeaker,
  resolveTurnHandling,
  resolveVoiceConfig,
} from '~engine/domain/voice'

const key = { ANTHROPIC_API_KEY: 'key' }
const ollama = { LLM_PROVIDER: 'ollama' }

const speech = {
  server: 'mlx',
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
    caseVoices: false,
    referenceClips: { female: 'agent/voices/female.wav', male: 'agent/voices/male.wav' },
    sampleRate: 24000,
    streaming: false,
    soundTags: true,
  },
}

const mac = { platform: 'darwin', arch: 'arm64' }
const linux = { platform: 'linux', arch: 'x64' }

const speaches = {
  server: 'speaches',
  stt: {
    baseURL: 'http://localhost:8000/v1',
    model: 'Systran/faster-whisper-base.en',
    language: 'en',
    streaming: false,
  },
  tts: {
    baseURL: 'http://localhost:8000/v1',
    model: 'speaches-ai/Kokoro-82M-v1.0-ONNX',
    voice: 'af_heart',
    caseVoices: true,
    sampleRate: 24000,
    streaming: false,
    soundTags: false,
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
      cameraControl: true,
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

  it('enables the camera for anthropic unless CAMERA_CONTROL turns it off', () => {
    expect(resolveVoiceConfig(key).cameraControl).toBe(true)
    expect(resolveVoiceConfig({ ...key, CAMERA_CONTROL: 'off' }).cameraControl).toBe(false)
    expect(resolveVoiceConfig(ollama).cameraControl).toBe(false)
    expect(resolveVoiceConfig({ ...ollama, CAMERA_CONTROL: 'on' }).cameraControl).toBe(false)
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

  it('synthesizes whole sentences unless streaming is switched on', () => {
    expect(resolveSpeechConfig({}).tts.streaming).toBe(false)
    expect(resolveSpeechConfig({ MLX_TTS_STREAM: 'auto' }).tts.streaming).toBe(false)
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

describe('speech server choice', () => {
  it('uses mlx on an Apple Silicon Mac and Speaches elsewhere', () => {
    expect(defaultSpeechServer(mac)).toBe('mlx')
    expect(defaultSpeechServer(linux)).toBe('speaches')
    expect(defaultSpeechServer({ platform: 'darwin', arch: 'x64' })).toBe('speaches')
    expect(defaultSpeechServer({ platform: 'win32', arch: 'x64' })).toBe('speaches')
  })

  it('resolves the Speaches models on Linux and ignores the MLX settings', () => {
    const env = { MLX_URL: 'http://mac:8001', MLX_STT_MODEL: 'mlx-community/other' }
    expect(resolveSpeechConfig(env, linux)).toEqual(speaches)
    expect(resolveSpeechConfig({}, mac)).toEqual(speech)
  })

  it('lets SPEECH_SERVER override the machine', () => {
    expect(resolveSpeechConfig({ SPEECH_SERVER: 'speaches' }, mac)).toEqual(speaches)
    expect(resolveSpeechConfig({ SPEECH_SERVER: 'MLX' }, linux)).toEqual(speech)
    expect(resolveSpeechConfig({ SPEECH_SERVER: '' }, linux).server).toBe('speaches')
    expect(() => resolveSpeechConfig({ SPEECH_SERVER: 'whisper' }, linux)).toThrow()
  })

  it('reads the Speaches settings', () => {
    const config = resolveSpeechConfig(
      {
        SPEACHES_URL: 'http://gpu:9000/',
        SPEACHES_STT_MODEL: 'Systran/faster-whisper-small.en',
        SPEACHES_TTS_MODEL: 'other/tts',
      },
      linux,
    )
    expect(config.stt.baseURL).toBe('http://gpu:9000/v1')
    expect(config.stt.model).toBe('Systran/faster-whisper-small.en')
    expect(config.tts.model).toBe('other/tts')
  })

  const steffan = { voice: 'am_michael', sex: 'male' as const }
  const gertrud = { voice: 'bf_emma', sex: 'female' as const }
  const doomguy = { voice: 'am_michael', sex: 'male' as const, voiceSample: 'doom.wav' }

  it('takes the voice of the case where the model has several voices', () => {
    expect(resolveTtsSpeaker(speaches.tts, steffan)).toEqual({ voice: 'am_michael' })
    expect(resolveTtsSpeaker(speaches.tts, doomguy)).toEqual({ voice: 'am_michael' })
    expect(resolveTtsSpeaker(speaches.tts)).toEqual({ voice: 'af_heart' })
  })

  it('clones a reference clip that matches the sex where the model has one voice', () => {
    expect(resolveTtsSpeaker(speech.tts, steffan)).toEqual({
      voice: 'default',
      referenceClip: 'agent/voices/male.wav',
    })
    expect(resolveTtsSpeaker(speech.tts, gertrud)).toEqual({
      voice: 'default',
      referenceClip: 'agent/voices/female.wav',
    })
  })

  it('always sends a clip so the speech server never keeps the last speaker', () => {
    expect(resolveTtsSpeaker(speech.tts)).toEqual({
      voice: 'default',
      referenceClip: 'agent/voices/female.wav',
    })
  })

  it('clones the uploaded sample of the persona before the clip for its sex', () => {
    expect(resolveTtsSpeaker(speech.tts, doomguy)).toEqual({
      voice: 'default',
      referenceClip: '.data/voices/doom.wav',
    })
  })

  it('clones the sample shipped with the app when nobody uploaded one', () => {
    const exists = (path: string) => path === 'public/voice-samples/doom.wav'
    expect(resolveTtsSpeaker(speech.tts, doomguy, exists)).toEqual({
      voice: 'default',
      referenceClip: 'public/voice-samples/doom.wav',
    })
  })

  it('falls back to the clip for the sex when the sample is gone', () => {
    const exists = (path: string) => !path.endsWith('/doom.wav')
    expect(resolveTtsSpeaker(speech.tts, doomguy, exists)).toEqual({
      voice: 'default',
      referenceClip: 'agent/voices/male.wav',
    })
  })

  it('falls back to the plain voice when the model has no clips', () => {
    const { referenceClips: _, ...plain } = speech.tts
    expect(resolveTtsSpeaker(plain, doomguy)).toEqual({ voice: 'default' })
  })
})
