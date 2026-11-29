import {
  moveBody,
  nextRelease,
  releaseBody,
  type BodyState,
  type BodyStep,
} from '~engine/domain/avatar'
import type { BodyToolCall } from '~engine/schemas/avatar'
import type { DebugMetric } from '~engine/schemas/debug'
import type { Speaker } from '~engine/schemas/transcript'

interface ScriptLine {
  speaker: Speaker
  text: string
  mood?: string
  move?: BodyToolCall
}

const HEART_ATTACK_SCRIPT: ScriptLine[] = [
  {
    speaker: 'patient',
    text: 'Hello, doctor. Thank you for seeing me so quickly.',
    move: { hands: 'raise', reason: 'Greets the doctor politely' },
  },
  {
    speaker: 'student',
    text: "Hello Mrs Müller, I'm Sam, one of the medical students. What's brought you in today?",
  },
  {
    speaker: 'patient',
    text: 'My chest hurts, doctor. It has been pressing for a while now.',
    move: { face: 'wince', reason: 'The chest pain hurts as she describes it' },
  },
  { speaker: 'student', text: 'That sounds frightening. Does the pain go anywhere else?' },
  { speaker: 'patient', text: 'A little into my left arm.' },
  { speaker: 'student', text: 'Could you hold both arms straight out in front of you, palms up?' },
  {
    speaker: 'patient',
    text: 'Like this?',
    move: {
      limbs: [{ limb: 'both_arms', raise: 90, direction: 'front', palm: 'up' }],
      seconds: 6,
      reason: 'The student asked her to hold her arms out',
    },
  },
  { speaker: 'student', text: 'Do you have any medical conditions?' },
  {
    speaker: 'patient',
    text: 'High blood pressure. I take pills for it.',
    move: { head: 'nod', reason: 'Confirms her blood pressure problem' },
  },
  { speaker: 'student', text: 'Have you ever smoked?' },
  {
    speaker: 'patient',
    text: 'For thirty years, yes. But not any more.',
    mood: 'sad',
    move: { mood: 'sad', gaze: 'down', reason: 'She is not proud of having smoked' },
  },
  { speaker: 'student', text: 'Is there anything you are particularly worried about?' },
  { speaker: 'patient', text: "That it's my heart. And that I can't live on my own any more." },
]

const TYPED_REPLY = "It's hard to put into words, doctor. It just doesn't feel right."

const GENERIC_SCRIPT: ScriptLine[] = [
  {
    speaker: 'patient',
    text: 'Hello, doctor.',
    move: { face: 'smile', hands: 'wave', reason: 'Friendly hello' },
  },
  {
    speaker: 'student',
    text: "Hi, I'm Sam, one of the medical students. What's brought you in?",
  },
  { speaker: 'patient', text: "I haven't been feeling right, doctor." },
  { speaker: 'student', text: 'I am sorry to hear that. When did it start?' },
  {
    speaker: 'patient',
    text: "It's been building for a while now.",
    move: { head: 'shake', reason: 'Unsure how long it has been going on' },
  },
  { speaker: 'student', text: 'Could you lift your left leg and bend the knee for me?' },
  {
    speaker: 'patient',
    text: 'Sure, like this.',
    move: {
      limbs: [{ limb: 'left_leg', raise: 60, bend: 70 }],
      seconds: 5,
      reason: 'The student asked him to lift his leg',
    },
  },
  { speaker: 'student', text: 'Can you copy me? Peace sign with your right hand.' },
  {
    speaker: 'patient',
    text: 'Peace.',
    move: {
      limbs: [
        {
          limb: 'right_arm',
          raise: 150,
          bend: 30,
          palm: 'forward',
          fingers: { thumb: 100, index: 0, middle: 0, ring: 100, pinky: 100 },
          spread: 60,
        },
      ],
      head_angle: { tilt: 20 },
      seconds: 5,
      reason: 'Copies the peace sign and head tilt',
    },
  },
  { speaker: 'student', text: 'Now both hands up, like this, and lean towards me.' },
  {
    speaker: 'patient',
    text: 'Like this?',
    move: {
      limbs: [
        {
          limb: 'both_arms',
          raise: 90,
          direction: 'side',
          bend: 90,
          rotation: 90,
          wrist: 40,
          shrug: 60,
          hand: 'open',
        },
      ],
      torso: { lean: 20, twist: 30 },
      seconds: 6,
      reason: 'Copies the goal-post arms and the lean',
    },
  },
]

const SIMULATED_PIPELINE = {
  stt: {
    provider: 'mlx',
    model: 'mlx-community/nemotron-3.5-asr-streaming-0.6b-8bit',
    endpoint: 'localhost:8001',
    language: 'en',
  },
  llm: { provider: 'anthropic', model: 'claude-haiku-5-5' },
  tts: {
    provider: 'mlx',
    model: 'mlx-community/chatterbox-turbo-4bit',
    endpoint: 'localhost:8001',
    voice: 'default',
  },
}

function between(low: number, high: number) {
  return Math.round(low + Math.random() * (high - low))
}

export function useSimulatedInterview(hold?: string): InterviewDriver {
  const store = useInterviewStore()
  const debug = useDebugStore()
  let heard = false
  let bodyState: BodyState = { body: store.patientBody, releases: { limbs: {} } }
  let releaseTimer: ReturnType<typeof setTimeout> | undefined

  function scheduleRelease() {
    clearTimeout(releaseTimer)
    const at = nextRelease(bodyState)
    if (at === null) return
    releaseTimer = setTimeout(
      () => {
        const step = releaseBody(bodyState, Date.now())
        if (!step) return scheduleRelease()
        debug.apply({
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

  function apply(step: BodyStep) {
    bodyState = step.state
    store.moveBody(step.move)
    scheduleRelease()
  }

  function perform({ reason, ...command }: BodyToolCall) {
    const step = moveBody(bodyState, command, Date.now())
    debug.apply({ kind: 'body', source: 'script', reason, command, move: step.move })
    apply(step)
  }

  function report(metric: DebugMetric) {
    debug.apply({ kind: 'metric', metric })
  }

  function reportReply(speechId: string, text: string) {
    if (heard) {
      const completionTokens = Math.ceil(text.length / 4)
      report({
        type: 'eou_metrics',
        speechId,
        endOfUtteranceDelayMs: between(280, 620),
        transcriptionDelayMs: between(120, 300),
      })
      report({
        type: 'llm_metrics',
        speechId,
        ttftMs: between(350, 1100),
        durationMs: between(1200, 2400),
        promptTokens: between(380, 520),
        completionTokens,
        tokensPerSecond: between(28, 46),
        cancelled: false,
      })
    }
    report({
      type: 'tts_metrics',
      speechId,
      ttfbMs: between(180, 520),
      durationMs: between(600, 1400),
      audioDurationMs: text.length * 62,
      charactersCount: text.length,
      cancelled: false,
    })
  }
  let cancelled = false
  let speaking: Speaker | null = null
  let queue = Promise.resolve()
  let typed = 0
  const timers = new Set<ReturnType<typeof setTimeout>>()

  function wait(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        timers.delete(timer)
        resolve()
      }, ms)
      timers.add(timer)
    })
  }

  function enqueue(task: () => Promise<void>) {
    queue = queue.then(task)
    return queue
  }

  async function say(line: ScriptLine, id: string) {
    const words = line.text.split(' ')

    if (line.speaker === 'patient') {
      reportReply(id, line.text)
      store.setPatientState('thinking')
      await wait(700)
      if (cancelled) return
      store.setPatientState('speaking')
      store.setPatientExpression(line.mood && JSON.stringify({ mood: line.mood }))
      if (line.move) perform(line.move)
      speaking = 'patient'
      for (const [position, word] of words.entries()) {
        if (cancelled) return
        store.pushSegment({
          id,
          speaker: 'patient',
          text: position === 0 ? word : ` ${word}`,
          final: false,
          mode: 'append',
        })
        await wait(150)
      }
      store.pushSegment({ id, speaker: 'patient', text: '', final: true, mode: 'append' })
      speaking = null
      store.setPatientState('listening')
      await wait(900)
      return
    }

    speaking = 'student'
    store.setStudentSpeaking(true)
    for (let position = 1; position <= words.length; position++) {
      if (cancelled) return
      store.pushSegment({
        id,
        speaker: 'student',
        text: words.slice(0, position).join(' '),
        final: position === words.length,
        mode: 'replace',
      })
      await wait(140)
    }
    speaking = null
    store.setStudentSpeaking(false)
    heard = true
    report({
      type: 'stt_metrics',
      durationMs: between(140, 380),
      audioDurationMs: words.length * 140,
    })
    await wait(300)
  }

  async function start() {
    const patient = store.patient
    if (!patient) return
    cancelled = false
    heard = false
    clearTimeout(releaseTimer)
    bodyState = { body: store.patientBody, releases: { limbs: {} } }
    debug.reset()
    debug.session = {
      room: `vip-${patient.id}-simulated`,
      identity: 'student-simulated',
      server: 'simulated',
      simulated: true,
    }
    debug.connection = 'connecting'
    store.setPhase('connecting')
    if (hold === 'connecting') return
    await wait(700)
    if (cancelled) return
    debug.connection = 'connected'
    debug.apply({
      kind: 'pipeline',
      pipeline: SIMULATED_PIPELINE,
      persona: { mood: patient.avatar.mood, bodyControl: true },
      runtime: { agents: 'simulated', node: 'simulated', room: `vip-${patient.id}-simulated` },
    })
    store.setPhase('waiting')
    if (hold === 'waiting') return
    await wait(900)
    if (cancelled) return
    if (hold === 'denied') return store.fail({ kind: 'mic-denied' })
    store.setPatientState('listening')
    store.setPhase('live')

    const script = patient.id === 'gertrud-heart-attack' ? HEART_ATTACK_SCRIPT : GENERIC_SCRIPT
    for (const [index, line] of script.entries()) {
      if (cancelled) return
      await enqueue(() => say(line, `sim-${index}`))
      if (hold === 'reconnecting' && index === 3) return store.setPhase('reconnecting')
    }
  }

  async function stop() {
    cancelled = true
    speaking = null
    store.setStudentSpeaking(false)
    for (const timer of timers) clearTimeout(timer)
    timers.clear()
    clearTimeout(releaseTimer)
  }

  async function setMuted(muted: boolean) {
    store.muted = muted
  }

  async function setCamera(on: boolean) {
    store.cameraOn = on
  }

  async function sendText(text: string) {
    typed += 1
    const turn = typed
    heard = true
    store.pushSegment({
      id: `sim-typed-${turn}`,
      speaker: 'student',
      text,
      final: true,
      mode: 'replace',
    })
    void enqueue(() => say({ speaker: 'patient', text: TYPED_REPLY }, `sim-reply-${turn}`))
  }

  async function resumeAudio() {
    store.audioBlocked = false
  }

  function level(speaker: Speaker) {
    if (speaking !== speaker) return 0
    if (speaker === 'student' && store.muted) return 0
    const t = performance.now() / 1000
    const syllable = Math.abs(Math.sin(t * 9.5)) * 0.45
    const phrase = (Math.sin(t * 2.3) + 1) * 0.18
    return Math.min(1, 0.12 + syllable + phrase)
  }

  return {
    start,
    stop,
    setMuted,
    setCamera,
    sendText,
    resumeAudio,
    patientLevel: () => level('patient'),
    studentLevel: () => level('student'),
    patientTrack: shallowRef(null),
    studentVideo: shallowRef(null),
  }
}
