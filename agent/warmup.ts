import { log } from '@livekit/agents'
import type OpenAI from 'openai'
import { type LlmConfig, VOICE_DEFAULTS, type VoiceConfig } from '~engine'

const WARMUP_SAMPLE_RATE = 16000
const WARMUP_SECONDS = 0.5
const WARMUP_PHRASE = 'Hello.'
const OLLAMA_LOOKUP_TIMEOUT_MS = 3000
const OLLAMA_LOAD_TIMEOUT_MS = 60000

function silentWav(): File {
  const samples = Math.round(WARMUP_SAMPLE_RATE * WARMUP_SECONDS)
  const dataBytes = samples * 2
  const wav = Buffer.alloc(44 + dataBytes)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + dataBytes, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(WARMUP_SAMPLE_RATE, 24)
  wav.writeUInt32LE(WARMUP_SAMPLE_RATE * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(dataBytes, 40)
  return new File([new Uint8Array(wav)], 'silence.wav', { type: 'audio/wav' })
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export async function warmSpeech(client: OpenAI, config: VoiceConfig): Promise<void> {
  const tasks: Array<{ name: string; run: () => Promise<unknown> }> = []

  if (config.stt.provider === 'speaches') {
    const { model, language } = config.stt
    tasks.push({
      name: `transcription model ${model}`,
      run: () => client.audio.transcriptions.create({ file: silentWav(), model, language }),
    })
  }

  if (config.tts.provider === 'speaches') {
    const voices = config.tts.custom
      ? [config.tts.custom]
      : [config.tts.voices.female, config.tts.voices.male]
    for (const { model, voice } of voices) {
      tasks.push({
        name: `speech model ${model}`,
        run: async () => {
          const response = await client.audio.speech.create({
            model,
            voice,
            input: WARMUP_PHRASE,
            response_format: 'pcm',
          })
          await response.arrayBuffer()
        },
      })
    }
  }

  const started = performance.now()
  const results = await Promise.allSettled(tasks.map((task) => task.run()))
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') return
    log().warn(
      `could not warm up ${tasks[index]!.name}: ${reason(result.reason)}. ` +
        'Is Speaches running (docker compose up -d) and set up (pnpm voice:setup)?',
    )
  })
  if (tasks.length > 0) {
    log().info(`speech warm-up finished in ${Math.round(performance.now() - started)} ms`)
  }
}

export async function warmOllama(llm: Extract<LlmConfig, { provider: 'ollama' }>): Promise<void> {
  const origin = llm.baseURL.replace(/\/v1$/, '')
  try {
    const response = await fetch(`${origin}/api/tags`, {
      signal: AbortSignal.timeout(OLLAMA_LOOKUP_TIMEOUT_MS),
    })
    const body = (await response.json()) as { models?: Array<{ name: string }> }
    const names = (body.models ?? []).map((model) => model.name)
    if (!names.includes(llm.model) && !names.includes(`${llm.model}:latest`)) {
      log().error(
        `Ollama has no model "${llm.model}". Run pnpm voice:setup, or set OLLAMA_MODEL to an installed model.`,
      )
      return
    }
    await fetch(`${origin}/api/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: llm.model, keep_alive: VOICE_DEFAULTS.ollamaKeepAlive }),
      signal: AbortSignal.timeout(OLLAMA_LOAD_TIMEOUT_MS),
    })
  } catch (error) {
    log().warn(`could not warm up Ollama at ${origin}: ${reason(error)}`)
  }
}
