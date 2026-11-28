import { log } from '@livekit/agents'
import { type LlmConfig, type SpeechConfig, VOICE_DEFAULTS } from '~engine'

const WARMUP_PHRASE = 'Hello.'
const OLLAMA_LOOKUP_TIMEOUT_MS = 3000
const OLLAMA_LOAD_TIMEOUT_MS = 60000

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function load(name: string, url: string, body?: unknown): Promise<void> {
  const started = performance.now()
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(VOICE_DEFAULTS.mlxLoadTimeoutMs),
    })
    if (!response.ok) throw new Error(`the server returned ${response.status}`)
    await response.arrayBuffer()
    log().info(`${name} loaded in ${Math.round(performance.now() - started)} ms`)
  } catch (error) {
    log().warn(
      `could not load ${name}: ${reason(error)}. ` +
        'Is the mlx-audio server running (pnpm voice:mlx)?',
    )
  }
}

export async function warmSpeech({ stt, tts }: SpeechConfig): Promise<void> {
  await load(
    `transcription model ${stt.model}`,
    `${stt.baseURL}/models?model_name=${encodeURIComponent(stt.model)}`,
  )
  await load(`speech model ${tts.model}`, `${tts.baseURL}/audio/speech`, {
    model: tts.model,
    voice: tts.voice,
    input: WARMUP_PHRASE,
    response_format: 'pcm',
  })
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
