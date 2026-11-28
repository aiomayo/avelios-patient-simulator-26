import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  type JobContext,
  ServerOptions,
  cli,
  defineAgent,
  inference,
  log,
  voice,
} from '@livekit/agents'
import * as anthropic from '@livekit/agents-plugin-anthropic'
import * as openai from '@livekit/agents-plugin-openai'
import { z } from 'zod'
import { PATIENT_INSTRUCTIONS, type LlmConfig, type VoiceConfig, resolveVoiceConfig } from '~engine'
import { APP_NAME } from '~shared/constants'

if (existsSync('.env')) process.loadEnvFile('.env')

function fail(message: string): never {
  console.error(`[${APP_NAME}] Cannot start agent: ${message}`)
  process.exit(1)
}

const REQUIRED_ENV = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const
const missing = REQUIRED_ENV.filter((name) => !process.env[name])
if (missing.length > 0) {
  fail(
    `missing environment variable(s) ${missing.join(', ')}.\n` +
      'Copy .env.example to .env and fill in your LiveKit Cloud keys (see README).',
  )
}

function loadVoiceConfig(): VoiceConfig {
  try {
    return resolveVoiceConfig(process.env)
  } catch (error) {
    if (error instanceof z.ZodError)
      return fail(`invalid voice configuration.\n${z.prettifyError(error)}`)
    throw error
  }
}

const config = loadVoiceConfig()

const SPEACHES_API_KEY = 'speaches'

function createLlm(llm: LlmConfig) {
  if (llm.provider === 'anthropic') {
    return new anthropic.LLM({ model: llm.model, apiKey: llm.apiKey })
  }
  return openai.LLM.withOllama({ model: llm.model, baseURL: llm.baseURL })
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    await ctx.connect()
    log().info(`agent joined ${ctx.room.name}`)

    const session = new voice.AgentSession({
      vad: new inference.VAD(),
      stt: new openai.STT({
        baseURL: config.stt.baseURL,
        apiKey: SPEACHES_API_KEY,
        model: config.stt.model,
        language: config.stt.language,
        useRealtime: false,
      }),
      llm: createLlm(config.llm),
      tts: new openai.TTS({
        baseURL: config.tts.baseURL,
        apiKey: SPEACHES_API_KEY,
        model: config.tts.model,
        voice: config.tts.voice as openai.TTSVoices,
      }),
    })

    await session.start({
      agent: new voice.Agent({ instructions: PATIENT_INSTRUCTIONS }),
      room: ctx.room,
    })
  },
})

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url) }))
