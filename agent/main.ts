import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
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
import { z } from 'zod'
import {
  BODY_TOOL_DESCRIPTION,
  BODY_TOOL_NAME,
  BodyToolSchema,
  DebugMessageSchema,
  SOUND_TAGS,
  type BodyMove,
  type BodyStep,
  type DebugMessage,
  type LlmConfig,
  type ToolSpeechLedger,
  type SttConfig,
  type TtsConfig,
  type TtsSpeaker,
  VOICE_DEFAULTS,
  type VoiceConfig,
  buildPatientInstructions,
  defaultPatientInstructions,
  resolveTtsSpeaker,
  buildSttPrompt,
  buildSttVocabulary,
  collapseRepetition,
  createSpokenTextFilter,
  createToolSpeechLedger,
  describeBody,
  describePersona,
  describePipeline,
  moveBody,
  nextRelease,
  releaseBody,
  resolveTurnHandling,
  resolveVoiceConfig,
  startBody,
  toReplyDebugMessage,
} from '~engine'
import { getDatabase } from '~database/client'
import { findPersona } from '~database/personas'
import {
  APP_NAME,
  BODY_RPC_METHOD,
  CAMERA_ATTRIBUTE,
  CASE_ATTRIBUTE,
  DEBUG_TOPIC,
} from '~shared/constants'
import { createCameraFeed } from './camera'
import { type SnapshotStore, attachSnapshots, createLookTool, createSpeechTracker } from './look'
import { SpeechTTS } from './speechTts'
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
      'Run pnpm dev:setup, which asks for them and saves them to .env.',
  )
}

function loadVoiceConfig(): VoiceConfig {
  try {
    return resolveVoiceConfig(process.env, process)
  } catch (error) {
    if (error instanceof z.ZodError)
      return fail(`invalid voice configuration.\n${z.prettifyError(error)}`)
    throw error
  }
}

const config = loadVoiceConfig()

const OLLAMA_API_KEY = 'ollama'
const SPEECH_API_KEY = 'local'
const BODY_RPC_TIMEOUT_MS = 3000

type AnthropicChat = Parameters<anthropic.LLM['chat']>[0]

class EffortLLM extends anthropic.LLM {
  readonly #effort: string
  readonly #snapshots: SnapshotStore

  constructor(
    options: ConstructorParameters<typeof anthropic.LLM>[0],
    effort: string,
    snapshots: SnapshotStore,
  ) {
    super(options)
    this.#effort = effort
    this.#snapshots = snapshots
  }

  override chat(options: AnthropicChat) {
    const extraKwargs = { ...options.extraKwargs, output_config: { effort: this.#effort } }
    return super.chat({ ...options, extraKwargs })
  }

  protected override _buildAnthropicContext(chatCtx: llm.ChatContext) {
    const context = super._buildAnthropicContext(chatCtx)
    attachSnapshots(context.messages, chatCtx, this.#snapshots)
    return context
  }
}

function createLlm(llm: LlmConfig, snapshots: SnapshotStore) {
  if (llm.provider === 'anthropic') {
    return new EffortLLM(
      { model: llm.model, apiKey: llm.apiKey, maxTokens: llm.maxReplyTokens },
      llm.effort,
      snapshots,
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
  const turn = VOICE_DEFAULTS.mlxSttTurnDetection
  return new openai.STT({
    baseURL: stt.baseURL,
    apiKey: SPEECH_API_KEY,
    model: stt.model,
    language: stt.language,
    ...(stt.streaming
      ? {
          useRealtime: true,
          turnDetection: {
            type: 'server_vad',
            threshold: turn.threshold,
            prefix_padding_ms: turn.prefixPaddingMs,
            silence_duration_ms: turn.silenceDurationMs,
          },
        }
      : { useRealtime: false, prompt: buildSttPrompt(vocabulary), temperature: 0 }),
  })
}

function createTts(tts: TtsConfig, speaker: TtsSpeaker) {
  return new SpeechTTS({
    ...tts,
    voice: speaker.voice,
    referenceAudio: speaker.referenceClip && resolve(speaker.referenceClip),
    streamingIntervalSeconds: VOICE_DEFAULTS.mlxTtsStreamingIntervalSeconds,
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
    const filter = createSpokenTextFilter(config.tts.soundTags ? SOUND_TAGS : [])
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

  override async transcriptionNode(
    text: Parameters<voice.Agent['transcriptionNode']>[0],
    modelSettings: voice.ModelSettings,
  ) {
    const source = await voice.Agent.default.transcriptionNode(this, text, modelSettings)
    if (!source) return source
    const filter = createSpokenTextFilter()
    type Chunk =
      Awaited<ReturnType<voice.Agent['transcriptionNode']>> extends ReadableStream<infer T> | null
        ? T
        : never
    return source.pipeThrough(
      new TransformStream<Chunk, Chunk>({
        transform(chunk, controller) {
          if (typeof chunk !== 'string') return controller.enqueue(chunk)
          const spoken = filter.push(chunk)
          if (spoken) controller.enqueue(spoken)
        },
        flush(controller) {
          const spoken = filter.flush()
          if (spoken) controller.enqueue(spoken)
        },
      }),
    )
  }
}

export default defineAgent({
  prewarm: async () => {
    void warmSpeech(config)
  },
  entry: async (ctx: JobContext) => {
    await ctx.connect()
    const participant = await ctx.waitForParticipant()
    const caseId = participant.attributes[CASE_ATTRIBUTE]
    const patientCase = caseId ? findPersona(getDatabase(), caseId) : undefined
    log().info(`agent joined ${ctx.room.name} as ${patientCase?.id ?? 'default patient'}`)

    if (config.llm.provider === 'ollama') void warmOllama(config.llm)

    const publishDebug = (message: DebugMessage) => {
      ctx.room.localParticipant
        ?.sendText(JSON.stringify(message), { topic: DEBUG_TOPIC })
        .catch((error: unknown) => log().warn({ error }, 'debug message not sent'))
    }

    const ledger = createToolSpeechLedger()
    let bodyState = startBody(patientCase?.avatar.mood ?? 'neutral')
    let delivery = Promise.resolve()
    let releaseTimer: ReturnType<typeof setTimeout> | undefined

    const deliver = (move: BodyMove) => {
      const payload = JSON.stringify(move)
      delivery = delivery.then(async () => {
        await ctx.room.localParticipant
          ?.performRpc({
            destinationIdentity: participant.identity,
            method: BODY_RPC_METHOD,
            payload,
            responseTimeout: BODY_RPC_TIMEOUT_MS,
          })
          .catch((error: unknown) => log().warn({ error }, 'body move not delivered'))
      })
    }

    const scheduleRelease = () => {
      clearTimeout(releaseTimer)
      const at = nextRelease(bodyState)
      if (at === null) return
      releaseTimer = setTimeout(
        () => {
          const step = releaseBody(bodyState, Date.now())
          if (!step) return scheduleRelease()
          publishDebug({
            kind: 'body',
            source: 'release',
            reason: 'the timed movement ended',
            command: {},
            move: step.move,
          })
          apply(step)
        },
        Math.max(0, at - Date.now()),
      )
    }

    const apply = (step: BodyStep) => {
      bodyState = step.state
      deliver(step.move)
      scheduleRelease()
    }

    const snapshots: SnapshotStore = new Map()
    const speech = createSpeechTracker()
    const camera = config.cameraControl ? createCameraFeed(ctx.room, participant.identity) : null

    const bodyTools = config.avatarControl
      ? {
          [BODY_TOOL_NAME]: llm.tool({
            description: BODY_TOOL_DESCRIPTION,
            parameters: BodyToolSchema,
            execute: async ({ reason, ...command }, { toolCallId }) => {
              const now = Date.now()
              const step = moveBody(bodyState, command, now)
              publishDebug({ kind: 'body', source: 'llm', reason, command, move: step.move })
              apply(step)
              return new llm.ToolResult(describeBody(step, now), {
                replyRequired: !ledger.spokeBefore(toolCallId),
              })
            },
          }),
        }
      : undefined

    const cameraTools = camera
      ? createLookTool({
          room: ctx.room,
          camera,
          snapshots,
          speech: speech.current,
          publishDebug,
        })
      : undefined

    const tools = bodyTools || cameraTools ? { ...bodyTools, ...cameraTools } : undefined

    const vocabulary = buildSttVocabulary(patientCase)
    const speaker = resolveTtsSpeaker(config.tts, patientCase, (path) => existsSync(path))
    const turn = resolveTurnHandling()
    const retry = { retryIntervalMs: VOICE_DEFAULTS.retryIntervalMs }

    const session = new voice.AgentSession({
      vad: new inference.VAD(),
      stt: createStt(config.stt, vocabulary),
      llm: createLlm(config.llm, snapshots),
      tts: createTts(config.tts, speaker),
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

    session.on(voice.AgentSessionEventTypes.UserStateChanged, speech.update)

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
      clearTimeout(releaseTimer)
      camera?.close()
      log().info(`session closed: ${reason}`)
      if (!error) return
      publishDebug({
        kind: 'error',
        source: 'session',
        message: `Session closed: ${reason}`,
        recoverable: false,
      })
    })

    if (camera) {
      await ctx.room.localParticipant
        ?.setAttributes({ [CAMERA_ATTRIBUTE]: 'on' })
        .catch((error: unknown) => log().warn({ error }, 'camera attribute not set'))
    }

    await session.start({
      agent: new PatientAgent(
        {
          instructions: patientCase
            ? buildPatientInstructions(patientCase, {
                body: config.avatarControl ? bodyState.body : undefined,
                soundTags: config.tts.soundTags,
                camera: config.cameraControl,
              })
            : defaultPatientInstructions(config.tts.soundTags),
          tools,
        },
        ledger,
      ),
      room: ctx.room,
    })

    publishDebug({
      kind: 'pipeline',
      pipeline: describePipeline(config, speaker.referenceClip ?? speaker.voice),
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
