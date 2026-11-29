import { describe, expect, it } from 'vitest'
import {
  DEBUG_MAX_ERRORS,
  DEBUG_MAX_LOOKS,
  DEBUG_MAX_MOVES,
  DEBUG_MAX_TURNS,
} from '~engine/config/debug'
import { initialBody, moveBody, startBody } from '~engine/domain/avatar'
import {
  EMPTY_DEBUG_STATE,
  applyDebugMessage,
  describeBodyCommand,
  describeMoveOutcome,
  describePersona,
  describePipeline,
  formatDuration,
  summarizeTurns,
  toReplyDebugMessage,
  turnResponseMs,
  turnSegments,
} from '~engine/domain/debug'
import { resolveVoiceConfig } from '~engine/domain/voice'
import { DebugMessageSchema, type DebugMetric, type DebugState } from '~engine/schemas/debug'

const eou = (speechId: string, endOfUtteranceDelayMs = 400): DebugMetric => ({
  type: 'eou_metrics',
  speechId,
  endOfUtteranceDelayMs,
  transcriptionDelayMs: 250,
})

const llm = (speechId: string, overrides: Partial<DebugMetric> = {}): DebugMetric =>
  ({
    type: 'llm_metrics',
    speechId,
    ttftMs: 600,
    durationMs: 1500,
    promptTokens: 200,
    completionTokens: 40,
    tokensPerSecond: 38,
    cancelled: false,
    ...overrides,
  }) as DebugMetric

const tts = (speechId: string, overrides: Partial<DebugMetric> = {}): DebugMetric =>
  ({
    type: 'tts_metrics',
    speechId,
    ttfbMs: 300,
    durationMs: 900,
    audioDurationMs: 2400,
    charactersCount: 42,
    cancelled: false,
    ...overrides,
  }) as DebugMetric

const stt = (durationMs = 220): DebugMetric => ({
  type: 'stt_metrics',
  durationMs,
  audioDurationMs: 1800,
})

function run(metrics: DebugMetric[], state: DebugState = EMPTY_DEBUG_STATE): DebugState {
  return metrics.reduce(
    (next, metric) => applyDebugMessage(next, { kind: 'metric', metric }),
    state,
  )
}

describe('describePipeline', () => {
  it('summarises the stack with hosts instead of full URLs', () => {
    expect(describePipeline(resolveVoiceConfig({ LLM_PROVIDER: 'ollama' }))).toEqual({
      stt: {
        provider: 'mlx',
        model: 'mlx-community/nemotron-3.5-asr-streaming-0.6b-8bit',
        endpoint: 'localhost:8001',
        language: 'en',
      },
      llm: { provider: 'ollama', model: 'vip-patient', endpoint: 'localhost:11434' },
      tts: {
        provider: 'mlx',
        model: 'mlx-community/chatterbox-turbo-4bit',
        endpoint: 'localhost:8001',
        voice: 'default',
      },
    })
  })

  it('never includes the Anthropic key', () => {
    const pipeline = describePipeline(resolveVoiceConfig({ ANTHROPIC_API_KEY: 'sk-secret' }))
    expect(JSON.stringify(pipeline)).not.toContain('sk-secret')
    expect(pipeline.llm).toEqual({ provider: 'anthropic', model: 'claude-haiku-5-5' })
  })
})

describe('DebugMessageSchema', () => {
  it('strips fields the panel does not use', () => {
    const parsed = DebugMessageSchema.parse({
      kind: 'metric',
      metric: { ...llm('s1'), requestId: 'r1', label: 'openai.LLM', timestamp: 1 },
    })
    expect(parsed).toEqual({ kind: 'metric', metric: llm('s1') })
  })

  it('rejects metric types the panel does not show', () => {
    const result = DebugMessageSchema.safeParse({
      kind: 'metric',
      metric: { type: 'vad_metrics', idleTimeMs: 1 },
    })
    expect(result.success).toBe(false)
  })
})

describe('applyDebugMessage', () => {
  it('stores the pipeline and runtime', () => {
    const config = resolveVoiceConfig({ LLM_PROVIDER: 'ollama' })
    const pipeline = describePipeline(config)
    const runtime = { agents: '1.11.0', node: 'v24.0.0', room: 'vip-a' }
    const state = applyDebugMessage(EMPTY_DEBUG_STATE, { kind: 'pipeline', pipeline, runtime })
    expect(state).toMatchObject({ pipeline, runtime, turns: [] })
  })

  it('groups metrics that share a speech id into one turn', () => {
    const state = run([eou('s1'), llm('s1'), tts('s1'), eou('s2'), llm('s2')])
    expect(state.turns.map((turn) => [turn.id, turn.index])).toEqual([
      ['s1', 1],
      ['s2', 2],
    ])
    expect(state.turns[0]).toMatchObject({
      turnEndMs: 400,
      transcriptionMs: 250,
      llm: { ttftMs: 600, promptTokens: 200, completionTokens: 40 },
      tts: { ttfbMs: 300, characters: 42 },
      cancelled: false,
    })
    expect(state.turns[1]!.tts).toBeNull()
  })

  it('attaches speech recognition to the next turn and adds up split recognitions', () => {
    const state = run([stt(200), stt(100), eou('s1'), stt(50)])
    expect(state.turns[0]!.stt).toEqual({ durationMs: 300, audioDurationMs: 3600 })
    expect(state.pendingStt).toEqual({ durationMs: 50, audioDurationMs: 1800 })
  })

  it('keeps the first audio delay and adds up later speech segments', () => {
    const state = run([tts('s1'), tts('s1', { ttfbMs: 90, charactersCount: 8 })])
    expect(state.turns[0]!.tts).toEqual({
      ttfbMs: 300,
      durationMs: 1800,
      audioDurationMs: 4800,
      characters: 50,
    })
  })

  it('marks a turn cancelled and treats negative timings as missing', () => {
    const state = run([eou('s1'), llm('s1', { ttftMs: -1, cancelled: true })])
    expect(state.turns[0]).toMatchObject({ cancelled: true, llm: { ttftMs: null } })
  })

  it('opens a new turn for a metric without a speech id', () => {
    const state = run([tts('s1'), { ...tts('x'), speechId: undefined } as DebugMetric])
    expect(state.turns.map((turn) => turn.id)).toEqual(['s1', 'turn-2'])
  })

  it('keeps only the most recent turns but continues numbering', () => {
    const metrics = Array.from({ length: DEBUG_MAX_TURNS + 5 }, (_, index) => eou(`s${index}`))
    const state = run(metrics)
    expect(state.turns).toHaveLength(DEBUG_MAX_TURNS)
    expect(state.turns.at(-1)!.index).toBe(DEBUG_MAX_TURNS + 5)
    expect(state.turns[0]!.id).toBe('s5')
  })

  it('does not mutate its input', () => {
    const start = run([eou('s1')])
    const snapshot = structuredClone(start)
    run([llm('s1')], start)
    expect(start).toEqual(snapshot)
  })
})

describe('reply and error messages', () => {
  it('converts the measured end-to-end latency to milliseconds', () => {
    expect(toReplyDebugMessage({ e2eLatency: 0.8424 })).toEqual({ kind: 'reply', e2eMs: 842 })
    expect(toReplyDebugMessage({})).toBeNull()
    expect(toReplyDebugMessage(undefined)).toBeNull()
    expect(toReplyDebugMessage({ e2eLatency: -1 })).toBeNull()
  })

  it('stores the end-to-end latency on the latest turn and prefers it as response time', () => {
    const state = applyDebugMessage(run([eou('s1'), llm('s1'), tts('s1')]), {
      kind: 'reply',
      e2eMs: 1650,
    })
    expect(state.turns[0]!.e2eMs).toBe(1650)
    expect(turnResponseMs(state.turns[0]!)).toBe(1650)
    expect(summarizeTurns(state.turns).lastMs).toBe(1650)
  })

  it('ignores a reply when there is no open turn', () => {
    expect(applyDebugMessage(EMPTY_DEBUG_STATE, { kind: 'reply', e2eMs: 5 })).toBe(
      EMPTY_DEBUG_STATE,
    )
    const state = applyDebugMessage(run([eou('s1')]), { kind: 'reply', e2eMs: 900 })
    expect(applyDebugMessage(state, { kind: 'reply', e2eMs: 100 }).turns[0]!.e2eMs).toBe(900)
  })

  it('keeps only the most recent errors', () => {
    let state = EMPTY_DEBUG_STATE
    for (let index = 0; index < DEBUG_MAX_ERRORS + 2; index += 1) {
      state = applyDebugMessage(state, {
        kind: 'error',
        source: 'llm',
        message: `failure ${index}`,
        recoverable: true,
      })
    }
    expect(state.errors).toHaveLength(DEBUG_MAX_ERRORS)
    expect(state.errors.at(-1)!.message).toBe(`failure ${DEBUG_MAX_ERRORS + 1}`)
  })
})

describe('turn timings', () => {
  it('adds the three waits into the response time', () => {
    const [turn] = run([eou('s1'), llm('s1'), tts('s1')]).turns
    expect(turnSegments(turn!)).toEqual([
      { key: 'turnEnd', ms: 400 },
      { key: 'llm', ms: 600 },
      { key: 'tts', ms: 300 },
    ])
    expect(turnResponseMs(turn!)).toBe(1300)
  })

  it('has no response time for a greeting that is speech only', () => {
    const [turn] = run([tts('greeting')]).turns
    expect(turnSegments(turn!)).toEqual([{ key: 'tts', ms: 300 }])
    expect(turnResponseMs(turn!)).toBeNull()
  })

  it('summarises last and average response time and token totals', () => {
    const state = run([
      tts('greeting'),
      eou('s1'),
      llm('s1'),
      tts('s1'),
      eou('s2', 800),
      llm('s2'),
      tts('s2'),
    ])
    expect(summarizeTurns(state.turns)).toEqual({
      turns: 3,
      lastMs: 1700,
      averageMs: 1500,
      promptTokens: 400,
      completionTokens: 80,
    })
  })

  it('summarises an empty session', () => {
    expect(summarizeTurns([])).toMatchObject({ turns: 0, lastMs: null, averageMs: null })
  })
})

describe('formatDuration', () => {
  it.each([
    [null, '–'],
    [0, '0 ms'],
    [612.4, '612 ms'],
    [1420, '1.42 s'],
  ] as const)('%s -> %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected)
  })
})

describe('body debug messages', () => {
  const wince = { face: 'laugh' as const, head: 'nod' as const }
  const message = (reason = 'sudden pain') =>
    DebugMessageSchema.parse({
      kind: 'body',
      source: 'llm',
      reason,
      command: wince,
      move: moveBody(startBody('fear'), wince, 0).move,
    })

  it('logs each move with its reason and the resulting body', () => {
    const state = applyDebugMessage(EMPTY_DEBUG_STATE, message('  sudden pain '))
    expect(state.moves).toEqual([
      {
        index: 1,
        source: 'llm',
        reason: 'sudden pain',
        command: wince,
        body: initialBody('fear'),
        moment: { face: 'laugh', head: 'nod', seconds: 4 },
      },
    ])
    expect(state.moveCount).toBe(1)
  })

  it(`keeps the last ${DEBUG_MAX_MOVES} moves and keeps counting`, () => {
    let state = EMPTY_DEBUG_STATE
    for (let i = 0; i < DEBUG_MAX_MOVES + 3; i++) state = applyDebugMessage(state, message())
    expect(state.moves).toHaveLength(DEBUG_MAX_MOVES)
    expect(state.moves[0]?.index).toBe(4)
    expect(state.moveCount).toBe(DEBUG_MAX_MOVES + 3)
  })

  it(`keeps the last ${DEBUG_MAX_LOOKS} webcam looks and keeps counting`, () => {
    let state = EMPTY_DEBUG_STATE
    for (let i = 0; i < DEBUG_MAX_LOOKS + 2; i++) {
      state = applyDebugMessage(state, { kind: 'look', reason: ' copy the pose ', photos: 3 })
    }
    expect(state.looks).toHaveLength(DEBUG_MAX_LOOKS)
    expect(state.looks.at(-1)).toEqual({
      index: DEBUG_MAX_LOOKS + 2,
      reason: 'copy the pose',
      photos: 3,
    })
    expect(state.lookCount).toBe(DEBUG_MAX_LOOKS + 2)
  })

  it('counts idle motions the renderer makes on its own', () => {
    let state = applyDebugMessage(EMPTY_DEBUG_STATE, { kind: 'idle', motion: 'glance' })
    state = applyDebugMessage(state, { kind: 'idle', motion: 'glance' })
    state = applyDebugMessage(state, { kind: 'idle', motion: 'nod' })
    expect(state.idle).toEqual({ glance: 2, nod: 1, eye_contact: 0, talking_hands: 0 })
    expect(EMPTY_DEBUG_STATE.idle.glance).toBe(0)
  })

  it('rejects idle motions it does not know', () => {
    expect(DebugMessageSchema.safeParse({ kind: 'idle', motion: 'dance' }).success).toBe(false)
  })

  it('keeps the persona when a later pipeline message has none', () => {
    const config = resolveVoiceConfig({ ANTHROPIC_API_KEY: 'k' })
    const pipeline = describePipeline(config)
    const runtime = { agents: '1.11.0', node: 'v24.0.0', room: 'vip-a' }
    const persona = describePersona(
      { manner: 'Anxious.', avatar: { model: 'a.glb', rig: 'avaturn', mood: 'fear' } },
      config,
    )
    let state = applyDebugMessage(EMPTY_DEBUG_STATE, {
      kind: 'pipeline',
      pipeline,
      runtime,
      persona,
    })
    state = applyDebugMessage(state, { kind: 'pipeline', pipeline, runtime })
    expect(state.persona).toEqual({
      mood: 'fear',
      manner: 'Anxious.',
      bodyControl: true,
      cameraControl: true,
    })
  })
})

describe('describePersona', () => {
  it('falls back to a neutral patient without a case', () => {
    expect(describePersona(undefined, resolveVoiceConfig({ LLM_PROVIDER: 'ollama' }))).toEqual({
      mood: 'neutral',
      manner: undefined,
      bodyControl: false,
      cameraControl: false,
    })
  })
})

describe('describeBodyCommand', () => {
  it('lists the parts that change and whether they are held', () => {
    expect(describeBodyCommand({ hands: 'thumbs_up', eyes: 'closed', hold: true })).toEqual([
      'eyes closed',
      'hands thumbs up',
      'held',
    ])
  })

  it('returns nothing for an empty command', () => {
    expect(describeBodyCommand({})).toEqual([])
  })

  it('lists limb poses and how long a brief move lasts', () => {
    expect(
      describeBodyCommand({
        limbs: [
          { limb: 'both_arms', raise: 90, palm: 'down' },
          { limb: 'right_leg', raise: 45, direction: 'side', bend: 30 },
        ],
        seconds: 10,
      }),
    ).toEqual(['both arms 90°, palm down', 'right leg 45° side, bend 30°', '10 s'])
  })

  it('lists the fine controls of a copied pose', () => {
    expect(
      describeBodyCommand({
        head_angle: { tilt: 15 },
        torso: { lean: 0 },
        limbs: [
          {
            limb: 'right_arm',
            raise: 90,
            heading: 90,
            bend: 90,
            rotation: 90,
            shrug: 30,
            wrist: 20,
            fingers: { index: 0, middle: 0, ring: 100 },
            spread: 60,
          },
        ],
        hold: true,
      }),
    ).toEqual([
      'head angle tilt 15°',
      'torso lean 0°',
      'right arm 90° heading 90°, bend 90°, rotation 90°, shrug 30, wrist 20°, fingers index 0 middle 0 ring 100, spread 60',
      'held',
    ])
  })
})

describe('describeMoveOutcome', () => {
  it('names the brief part and what stays afterwards', () => {
    const { body, moment } = moveBody(startBody('fear'), { face: 'laugh', head: 'nod' }, 0).move
    expect(describeMoveOutcome(body, moment)).toBe('For 4 s: face laugh, head nod. Holds mood fear')
  })

  it('lists only the held parts that differ from rest', () => {
    const { body, moment } = moveBody(
      startBody('happy'),
      { face: 'smile', hands: 'show', hold: true },
      0,
    ).move
    expect(describeMoveOutcome(body, moment)).toBe('Holds mood happy, face smile, hands show')
  })

  it('names a held head angle and lean', () => {
    const { body, moment } = moveBody(
      startBody('neutral'),
      { head_angle: { turn: 20 }, torso: { lean: 10 }, hold: true },
      0,
    ).move
    expect(describeMoveOutcome(body, moment)).toBe(
      'Holds mood neutral, head turned 20° to your left, upper body leaning 10° forward',
    )
  })

  it('names limb poses, timed or held', () => {
    const held = moveBody(
      startBody('neutral'),
      { limbs: [{ limb: 'both_arms', raise: 90 }], hold: true },
      0,
    ).state
    const { body, moment } = moveBody(held, { limbs: [{ limb: 'left_leg', raise: 30 }] }, 0).move
    expect(describeMoveOutcome(body, moment)).toBe(
      'Holds mood neutral, both arms raised 90° to the front, left leg lifted 30° to the front',
    )
  })
})
