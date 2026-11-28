import { existsSync } from 'node:fs'
import { z } from 'zod'
import { VOICE_DEFAULTS, type VoiceConfig, resolveVoiceConfig } from '~engine'

if (existsSync('.env')) process.loadEnvFile('.env')

function loadConfig(): VoiceConfig {
  try {
    return resolveVoiceConfig(process.env)
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error
    console.error(`Invalid voice configuration.\n${z.prettifyError(error)}`)
    process.exit(1)
  }
}

const config = loadConfig()
const failures: string[] = []

async function request(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (!response.ok) throw new Error(`${init?.method ?? 'GET'} ${url} returned ${response.status}`)
  return response
}

function post(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

async function step(label: string, run: () => Promise<string>) {
  try {
    console.log(`${label}: ${await run()}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    failures.push(`${label}: ${message}`)
    console.error(`${label}: failed (${message})`)
  }
}

async function setupSpeech() {
  const { stt, tts } = config

  await step('mlx-audio', async () => {
    await request(`${tts.baseURL}/models`)
    return `reachable at ${tts.baseURL.replace(/\/v1$/, '')}`
  })
  if (failures.length > 0) {
    console.error('Start it in another terminal with: pnpm voice:mlx')
    return
  }

  await step(stt.model, async () => {
    await request(`${stt.baseURL}/models?model_name=${encodeURIComponent(stt.model)}`, {
      method: 'POST',
      signal: AbortSignal.timeout(VOICE_DEFAULTS.mlxLoadTimeoutMs),
    })
    return 'downloaded and loaded'
  })

  await step(tts.model, async () => {
    const response = await request(`${tts.baseURL}/audio/speech`, {
      ...post({ model: tts.model, voice: tts.voice, input: 'Hello.', response_format: 'pcm' }),
      signal: AbortSignal.timeout(VOICE_DEFAULTS.mlxLoadTimeoutMs),
    })
    const bytes = (await response.arrayBuffer()).byteLength
    if (bytes === 0) throw new Error('the server returned no audio')
    return `downloaded and loaded, test phrase returned ${bytes} bytes`
  })
}

async function setupOllama() {
  if (config.llm.provider !== 'ollama') return
  const origin = config.llm.baseURL.replace(/\/v1$/, '')
  const { model } = config.llm
  if (model !== VOICE_DEFAULTS.ollamaModel) {
    console.log(`Ollama: OLLAMA_MODEL is ${model}, leaving it as it is`)
    return
  }
  const base = VOICE_DEFAULTS.ollamaBaseModel

  await step(`Ollama ${base}`, async () => {
    const body = (await (await request(`${origin}/api/tags`)).json()) as {
      models?: Array<{ name: string }>
    }
    if ((body.models ?? []).some((entry) => entry.name === base)) return 'already pulled'
    await request(`${origin}/api/pull`, post({ model: base, stream: false }))
    return 'pulled'
  })

  await step(`Ollama ${model}`, async () => {
    await request(
      `${origin}/api/create`,
      post({
        model,
        from: base,
        parameters: { num_ctx: VOICE_DEFAULTS.ollamaContextTokens },
        stream: false,
      }),
    )
    return `created from ${base} with a ${VOICE_DEFAULTS.ollamaContextTokens}-token context`
  })
}

await setupSpeech()
await setupOllama()

if (failures.length > 0) process.exit(1)
