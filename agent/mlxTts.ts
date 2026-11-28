import {
  APIConnectionError,
  type APIConnectOptions,
  APITimeoutError,
  AudioByteStream,
  DEFAULT_API_CONNECT_OPTIONS,
  shortuuid,
  tts,
} from '@livekit/agents'

const CHANNELS = 1

export interface MlxTtsOptions {
  baseURL: string
  model: string
  voice: string
  streaming: boolean
  sampleRate: number
  streamingIntervalSeconds: number
}

type Frame = ReturnType<AudioByteStream['write']>[number]

export class MlxTTS extends tts.TTS {
  label = 'mlx.TTS'
  readonly #options: MlxTtsOptions

  constructor(options: MlxTtsOptions) {
    super(options.sampleRate, CHANNELS, { streaming: false })
    this.#options = options
  }

  override get model(): string {
    return this.#options.model
  }

  override get provider(): string {
    return new URL(this.#options.baseURL).host
  }

  synthesize(
    text: string,
    connOptions?: APIConnectOptions,
    abortSignal?: AbortSignal,
  ): tts.ChunkedStream {
    return new MlxChunkedStream(this, text, this.#options, connOptions, abortSignal)
  }

  stream(): tts.SynthesizeStream {
    throw new Error('mlx.TTS takes one sentence per request')
  }
}

class MlxChunkedStream extends tts.ChunkedStream {
  label = 'mlx.ChunkedStream'
  readonly #options: MlxTtsOptions
  readonly #idleTimeoutMs: number

  constructor(
    owner: MlxTTS,
    text: string,
    options: MlxTtsOptions,
    connOptions: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS,
    abortSignal?: AbortSignal,
  ) {
    super(text, owner, connOptions, abortSignal)
    this.#options = options
    this.#idleTimeoutMs = connOptions.timeoutMs
  }

  protected async run(): Promise<void> {
    const { baseURL, model, voice, streaming, sampleRate, streamingIntervalSeconds } = this.#options
    const requestId = shortuuid()
    const idle = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(() => idle.abort(), this.#idleTimeoutMs)
    }

    let held: Frame | undefined
    const emit = (frame: Frame) => {
      if (held) this.queue.put({ requestId, segmentId: requestId, frame: held, final: false })
      held = frame
    }

    try {
      arm()
      const response = await fetch(`${baseURL}/audio/speech`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          voice,
          input: this.inputText,
          response_format: 'pcm',
          stream: streaming,
          streaming_interval: streamingIntervalSeconds,
        }),
        signal: AbortSignal.any([this.abortSignal, idle.signal]),
      })
      if (!response.ok || !response.body) {
        throw new APIConnectionError({ message: `mlx-audio returned ${response.status}` })
      }

      const frames = new AudioByteStream(sampleRate, CHANNELS)
      for await (const chunk of response.body) {
        arm()
        for (const frame of frames.write(chunk)) emit(frame)
      }
      for (const frame of frames.flush()) emit(frame)
      if (held) this.queue.put({ requestId, segmentId: requestId, frame: held, final: true })
    } catch (error) {
      if (this.abortSignal.aborted) return
      if (idle.signal.aborted) {
        throw new APITimeoutError({
          message: `mlx-audio sent no audio for ${this.#idleTimeoutMs} ms`,
        })
      }
      if (error instanceof APIConnectionError) throw error
      throw new APIConnectionError({
        message: `mlx-audio request failed: ${error instanceof Error ? error.message : String(error)}`,
      })
    } finally {
      clearTimeout(timer)
      this.queue.close()
    }
  }
}
