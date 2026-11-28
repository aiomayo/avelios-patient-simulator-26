import { existsSync } from 'node:fs'
import { VOICE_DEFAULTS, listSpeachesModels, resolveVoiceConfig } from '~engine'

if (existsSync('.env')) process.loadEnvFile('.env')

const config = resolveVoiceConfig(process.env)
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

async function setupSpeaches() {
  const models = listSpeachesModels(config)
  if (models.length === 0) return
  const origin = (
    config.stt.provider === 'speaches'
      ? config.stt.baseURL
      : config.tts.provider === 'speaches'
        ? config.tts.baseURL
        : ''
  ).replace(/\/v1$/, '')

  let installed: string[] = []
  await step('Speaches', async () => {
    const body = (await (await request(`${origin}/v1/models`)).json()) as {
      data?: Array<{ id: string }>
    }
    installed = (body.data ?? []).map((model) => model.id)
    return `reachable at ${origin}`
  })
  if (failures.length > 0) {
    console.error('Start it with: docker compose up -d')
    return
  }

  for (const model of models) {
    await step(model, async () => {
      if (installed.includes(model)) return 'already downloaded'
      await request(`${origin}/v1/models/${model}`, { method: 'POST' })
      return 'downloaded'
    })
  }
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

await setupSpeaches()
await setupOllama()

if (failures.length > 0) process.exit(1)
