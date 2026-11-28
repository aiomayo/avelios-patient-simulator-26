import { log } from '@livekit/agents'
import { type LlmConfig, type SpeechConfig, VOICE_DEFAULTS } from '~engine'

const WARMUP_PHRASE = 'Hello.'
const OLLAMA_LOOKUP_TIMEOUT_MS = 3000
const SERVER_POLL_INTERVAL_MS = 2000
const SERVER_POLL_TIMEOUT_MS = 2000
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
      signal: AbortSignal.timeout(VOICE_DEFAULTS.speechLoadTimeoutMs),
    })
    if (!response.ok) throw new Error(`the server returned ${response.status}`)
    await response.arrayBuffer()
    log().info(`${name} loaded in ${Math.round(performance.now() - started)} ms`)
  } catch (error) {
    log().warn(`could not load ${name}: ${reason(error)}`)
  }
}

async function serverReady(baseURL: string): Promise<boolean> {
  const deadline = performance.now() + VOICE_DEFAULTS.speechLoadTimeoutMs
  let announced = false
  while (performance.now() < deadline) {
    try {
      const response = await fetch(`${baseURL}/models`, {
        signal: AbortSignal.timeout(SERVER_POLL_TIMEOUT_MS),
      })
      if (response.ok) return true
    } catch {
      if (!announced) log().info(`waiting for the speech server at ${baseURL}`)
      announced = true
    }
    await new Promise((done) => setTimeout(done, SERVER_POLL_INTERVAL_MS))
  }
  log().warn(`no speech server at ${baseURL}. Start it with pnpm dev or pnpm dev:speech.`)
  return false
}

async function downloadMissing(baseURL: string, models: string[]): Promise<void> {
  let installed: string[] = []
  try {
    const response = await fetch(`${baseURL}/models`)
    const body = (await response.json()) as { data?: Array<{ id: string }> }
    installed = (body.data ?? []).map((model) => model.id)
  } catch (error) {
    log().warn(`could not list the speech models: ${reason(error)}`)
  }
  for (const model of new Set(models)) {
    if (!installed.includes(model)) await load(`model ${model}`, `${baseURL}/models/${model}`)
  }
}

export async function warmSpeech({ server, stt, tts }: SpeechConfig): Promise<void> {
  if (!(await serverReady(tts.baseURL))) return
  if (server === 'speaches') {
    await downloadMissing(tts.baseURL, [stt.model, tts.model])
  } else {
    await load(
      `transcription model ${stt.model}`,
      `${stt.baseURL}/models?model_name=${encodeURIComponent(stt.model)}`,
    )
  }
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
        `Ollama has no model "${llm.model}". Run pnpm dev:setup, or set OLLAMA_MODEL to an installed model.`,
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
