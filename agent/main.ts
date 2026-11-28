import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TransformStream } from 'node:stream/web'
import {
  type JobContext,
  ServerOptions,
  cli,
  defineAgent,
  inference,
  llm,
  log,
  type stt,
  version,
  voice,
} from '@livekit/agents'
import * as anthropic from '@livekit/agents-plugin-anthropic'
import * as openai from '@livekit/agents-plugin-openai'
import OpenAI from 'openai'
import { z } from 'zod'
import {
  BODY_TOOL_DESCRIPTION,
  BODY_TOOL_NAME,
  BodyToolSchema,
  DebugMessageSchema,
  PATIENT_INSTRUCTIONS,
  type DebugMessage,
  type LlmConfig,
  type ToolSpeechLedger,
  type SpeechVoice,
  type SttConfig,
  type TtsConfig,
  VOICE_DEFAULTS,
  type VoiceConfig,
  buildPatientInstructions,
  buildSttPrompt,
  buildSttVocabulary,
  collapseRepetition,
  createSpokenTextFilter,
  createToolSpeechLedger,
  describeBody,
  describePersona,
  describePipeline,
  getCase,
  initialBody,
  moveBody,
  resolveTtsVoice,
  resolveTurnHandling,
  resolveVoiceConfig,
  toReplyDebugMessage,
} from '~engine'
import { APP_NAME, BODY_RPC_METHOD, CASE_ATTRIBUTE, DEBUG_TOPIC } from '~shared/constants'
import { warmOllama, warmSpeech } from './warmup'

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
const OLLAMA_API_KEY = 'ollama'
const BODY_RPC_TIMEOUT_MS = 3000

const speachesBaseURL =
  config.stt.provider === 'speaches'
    ? config.stt.baseURL
    : config.tts.provider === 'speaches'
      ? config.tts.baseURL
      : undefined

const speaches = speachesBaseURL
  ? new OpenAI({
      baseURL: speachesBaseURL,
      apiKey: SPEACHES_API_KEY,
      maxRetries: 1,
      timeout: VOICE_DEFAULTS.speechTimeoutMs,
    })
  : undefined

type AnthropicChat = Parameters<anthropic.LLM['chat']>[0]

class EffortLLM extends anthropic.LLM {
  readonly #effort: string

  constructor(options: ConstructorParameters<typeof anthropic.LLM>[0], effort: string) {
    super(options)
    this.#effort = effort
  }

  override chat(options: AnthropicChat) {
    const extraKwargs = { ...options.extraKwargs, output_config: { effort: this.#effort } }
    return super.chat({ ...options, extraKwargs })
  }
}

function createLlm(llm: LlmConfig) {
  if (llm.provider === 'anthropic') {
    return new EffortLLM(
      { model: llm.model, apiKey: llm.apiKey, maxTokens: llm.maxReplyTokens },
      llm.effort,
    )
  }
  return new openai.LLM({
    model: llm.model,
    baseURL: llm.baseURL,
    apiKey: OLLAMA_API_KEY,
    maxCompletionTokens: llm.maxReplyTokens,
  })
}

function createStt(stt: SttConfig, vocabulary: string[]) {
  if (stt.provider === 'livekit') {
    return new inference.STT({ model: stt.model, language: stt.language })
  }
  return new openai.STT({
    client: speaches,
    apiKey: SPEACHES_API_KEY,
    model: stt.model,
    language: stt.language,
    prompt: buildSttPrompt(vocabulary),
    temperature: 0,
    useRealtime: false,
  })
}

function createTts(tts: TtsConfig, { model, voice }: SpeechVoice) {
  if (tts.provider === 'livekit') return new inference.TTS({ model, voice })
  return new openai.TTS({
    client: speaches,
    apiKey: SPEACHES_API_KEY,
    model,
    voice: voice as openai.TTSVoices,
  })
}

class PatientAgent extends voice.Agent {
  readonly #ledger: ToolSpeechLedger

  constructor(options: voice.AgentOptions<unknown>, ledger: ToolSpeechLedger) {
    super(options)
    this.#ledger = ledger
  }

  override async sttNode(
    audio: Parameters<voice.Agent['sttNode']>[0],
    modelSettings: voice.ModelSettings,
  ) {
    const source = await voice.Agent.default.sttNode(this, audio, modelSettings)
    if (!source) return null
    return source.pipeThrough(
      new TransformStream<stt.SpeechEvent | string, stt.SpeechEvent | string>({
        transform(event, controller) {
          if (typeof event === 'string') return controller.enqueue(collapseRepetition(event))
          if (!event.alternatives) return controller.enqueue(event)
          const [first, ...rest] = event.alternatives.map((alternative) => ({
            ...alternative,
            text: collapseRepetition(alternative.text),
          }))
          controller.enqueue(first ? { ...event, alternatives: [first, ...rest] } : event)
        },
      }),
    )
  }

  override async llmNode(
    chatCtx: llm.ChatContext,
    toolCtx: llm.ToolContext,
    modelSettings: voice.ModelSettings,
  ) {
    const source = await voice.Agent.default.llmNode(this, chatCtx, toolCtx, modelSettings)
    if (!source) return null
    const filter = createSpokenTextFilter()
    const reply = this.#ledger.reply()
    let lastId = ''
    return source.pipeThrough(
      new TransformStream<llm.ChatChunk | string, llm.ChatChunk | string>({
        transform(chunk, controller) {
          if (typeof chunk === 'string') {
            const text = filter.push(chunk)
            reply.heard(text)
            if (text) controller.enqueue(text)
            return
          }
          lastId = chunk.id
          for (const call of chunk.delta?.toolCalls ?? []) reply.called(call.callId)
          if (chunk.delta?.content === undefined) return controller.enqueue(chunk)
          const content = filter.push(chunk.delta.content)
          reply.heard(content)
          if (content || chunk.delta.toolCalls?.length || chunk.usage) {
            controller.enqueue({ ...chunk, delta: { ...chunk.delta, content } })
          }
        },
        flush(controller) {
          const content = filter.flush()
          if (content) controller.enqueue({ id: lastId, delta: { role: 'assistant', content } })
        },
      }),
    )
  }
}

export default defineAgent({
  prewarm: async () => {
    if (speaches) await warmSpeech(speaches, config)
  },
  entry: async (ctx: JobContext) => {
    await ctx.connect()
    const participant = await ctx.waitForParticipant()
    const patientCase = getCase(participant.attributes[CASE_ATTRIBUTE])
    log().info(`agent joined ${ctx.room.name} as ${patientCase?.id ?? 'default patient'}`)

    if (config.llm.provider === 'ollama') void warmOllama(config.llm)

    const publishDebug = (message: DebugMessage) => {
      ctx.room.localParticipant
        ?.sendText(JSON.stringify(message), { topic: DEBUG_TOPIC })
        .catch((error: unknown) => log().warn({ error }, 'debug message not sent'))
    }

    const ledger = createToolSpeechLedger()
    let body = initialBody(patientCase?.avatar.mood ?? 'neutral')
    const tools = config.avatarControl
      ? {
          [BODY_TOOL_NAME]: llm.tool({
            description: BODY_TOOL_DESCRIPTION,
            parameters: BodyToolSchema,
            execute: async ({ reason, ...command }, { toolCallId }) => {
              const move = moveBody(body, command)
              body = move.body
              publishDebug({ kind: 'body', source: 'llm', reason, command, move })
              await ctx.room.localParticipant
                ?.performRpc({
                  destinationIdentity: participant.identity,
                  method: BODY_RPC_METHOD,
                  payload: JSON.stringify(move),
                  responseTimeout: BODY_RPC_TIMEOUT_MS,
                })
                .catch((error: unknown) => log().warn({ error }, 'body move not delivered'))
              return new llm.ToolResult(describeBody(move.body, move.moment), {
                replyRequired: !ledger.spokeBefore(toolCallId),
              })
            },
          }),
        }
      : undefined

    const expressive = config.tts.provider === 'livekit'
    const speechVoice = resolveTtsVoice(config.tts, patientCase)
    const vocabulary = buildSttVocabulary(patientCase)
    const turn = resolveTurnHandling(config)
    const retry = { retryIntervalMs: VOICE_DEFAULTS.retryIntervalMs }

    const session = new voice.AgentSession({
      vad: new inference.VAD(),
      stt: createStt(config.stt, vocabulary),
      llm: createLlm(config.llm),
      tts: createTts(config.tts, speechVoice),
      expressive,
      turnHandling: {
        turnDetection: new inference.TurnDetector(turn.turnDetector),
        endpointing: turn.endpointing,
        interruption: turn.interruption,
        preemptiveGeneration: turn.preemptiveGeneration,
      },
      connOptions: {
        llmConnOptions: { ...retry, maxRetry: 2, timeoutMs: VOICE_DEFAULTS.llmTimeoutMs },
        sttConnOptions: { ...retry, maxRetry: 2, timeoutMs: VOICE_DEFAULTS.speechTimeoutMs },
        ttsConnOptions: { ...retry, maxRetry: 1, timeoutMs: VOICE_DEFAULTS.speechTimeoutMs },
      },
      ...(config.stt.provider === 'livekit'
        ? { keytermsOptions: { keyterms: vocabulary, keytermDetection: { enabled: false } } }
        : {}),
    })

    session.on(voice.AgentSessionEventTypes.MetricsCollected, (event) => {
      const message = DebugMessageSchema.safeParse({ kind: 'metric', metric: event.metrics })
      if (message.success) publishDebug(message.data)
    })

    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, ({ item }) => {
      if (item.type !== 'message' || item.role !== 'assistant') return
      const reply = toReplyDebugMessage(item.metrics)
      if (reply) publishDebug(reply)
    })

    session.on(voice.AgentSessionEventTypes.Error, ({ error }) => {
      const cause: unknown = 'error' in error ? error.error : error
      const message = cause instanceof Error ? cause.message : String(cause)
      log().error(`${error.type}: ${message}`)
      publishDebug({
        kind: 'error',
        source: error.type,
        message,
        recoverable: error.recoverable,
      })
    })

    session.on(voice.AgentSessionEventTypes.Close, ({ reason, error }) => {
      log().info(`session closed: ${reason}`)
      if (!error) return
      publishDebug({
        kind: 'error',
        source: 'session',
        message: `Session closed: ${reason}`,
        recoverable: false,
      })
    })

    await session.start({
      agent: new PatientAgent(
        {
          instructions: patientCase
            ? buildPatientInstructions(patientCase, {
                expressive,
                body: config.avatarControl ? body : undefined,
              })
            : PATIENT_INSTRUCTIONS,
          tools,
        },
        ledger,
      ),
      room: ctx.room,
    })

    publishDebug({
      kind: 'pipeline',
      pipeline: describePipeline(config, speechVoice),
      persona: describePersona(patientCase, config),
      runtime: {
        agents: version,
        node: process.version,
        room: ctx.room.name ?? '',
        caseId: patientCase?.id,
      },
    })

    if (patientCase) await session.say(patientCase.greeting)
  },
})

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url) }))
