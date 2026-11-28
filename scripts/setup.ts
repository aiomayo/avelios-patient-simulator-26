import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { z } from 'zod'
import {
  type LlmConfig,
  VOICE_DEFAULTS,
  type VoiceConfig,
  missingSettings,
  resolveVoiceConfig,
  setEnvValues,
} from '~engine'

const ENV_FILE = '.env'
const ENV_TEMPLATE = '.env.example'
const AVATAR_SCRIPT = 'scripts/fetch-avatars.mjs'

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function ensureEnvFile() {
  if (existsSync(ENV_FILE)) return
  copyFileSync(ENV_TEMPLATE, ENV_FILE)
  console.log(`Created ${ENV_FILE} from ${ENV_TEMPLATE}`)
}

async function askForMissingSettings() {
  const missing = missingSettings(process.env)
  if (missing.length === 0) return

  const list = missing.map(({ key, description }) => `  ${key}: ${description}`).join('\n')
  if (!process.stdin.isTTY) fail(`Set these in ${ENV_FILE}:\n${list}`)

  console.log(`${ENV_FILE} needs ${missing.length} more value(s). They are saved to ${ENV_FILE}.`)
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  const answers: Record<string, string> = {}
  try {
    for (const { key, description } of missing) {
      const answer = (await prompt.question(`${key} (${description}): `)).trim()
      if (answer === '') fail(`${key} is required. Set these in ${ENV_FILE}:\n${list}`)
      answers[key] = answer
    }
  } finally {
    prompt.close()
  }

  writeFileSync(ENV_FILE, setEnvValues(readFileSync(ENV_FILE, 'utf8'), answers))
  Object.assign(process.env, answers)
}

function loadConfig(): VoiceConfig {
  try {
    return resolveVoiceConfig(process.env, process)
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error
    fail(`Invalid voice configuration in ${ENV_FILE}.\n${z.prettifyError(error)}`)
  }
}

function fetchAvatars() {
  const { status } = spawnSync(process.execPath, [AVATAR_SCRIPT], { stdio: 'inherit' })
  if (status !== 0) fail('Could not fetch the avatar models.')
}

async function request(url: string, body?: unknown): Promise<Response> {
  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response
}

async function prepareOllama(llm: Extract<LlmConfig, { provider: 'ollama' }>) {
  const origin = llm.baseURL.replace(/\/v1$/, '')
  const { model } = llm
  const base = VOICE_DEFAULTS.ollamaBaseModel

  const tags = (await (await request(`${origin}/api/tags`)).json()) as {
    models?: Array<{ name: string }>
  }
  const names = (tags.models ?? []).map((entry) => entry.name)
  if (names.includes(model) || names.includes(`${model}:latest`)) return
  if (model !== VOICE_DEFAULTS.ollamaModel) {
    fail(`Ollama has no model "${model}". Pull it, or remove OLLAMA_MODEL from ${ENV_FILE}.`)
  }

  if (!names.includes(base)) {
    console.log(`Ollama: pulling ${base}`)
    await request(`${origin}/api/pull`, { model: base, stream: false })
  }
  console.log(`Ollama: creating ${model} from ${base}`)
  await request(`${origin}/api/create`, {
    model,
    from: base,
    parameters: { num_ctx: VOICE_DEFAULTS.ollamaContextTokens },
    stream: false,
  })
}

ensureEnvFile()
process.loadEnvFile(ENV_FILE)
await askForMissingSettings()
const { llm } = loadConfig()
fetchAvatars()

if (llm.provider === 'ollama') {
  try {
    await prepareOllama(llm)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    fail(`Could not prepare Ollama at ${llm.baseURL} (${message}). Is Ollama running?`)
  }
}
