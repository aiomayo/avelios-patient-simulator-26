import modelUrl from '@met4citizen/headaudio/dist/model-en-mixed.bin?url'
import workletUrl from '@met4citizen/headaudio/dist/headworklet.min.mjs?url'
import type { HeadAudio } from '@met4citizen/headaudio/dist/headaudio.min.mjs'
import type { TalkingHead, TalkingHeadAvatar } from '@met4citizen/talkinghead'
import type { Ref } from 'vue'
import { FRAME_HANDS, FRAME_PART_BONES, MOVE_STAGING, type FramePart } from '~engine/config/avatar'
import {
  chooseFrame,
  moveOrder,
  readyToMove,
  type AvatarAttention,
  type AvatarCue,
} from '~engine/domain/avatar'
import { easeLimb, limbParts, limbSteps, type LimbStep } from '~engine/domain/limbs'
import {
  NO_INSETS,
  frameTarget,
  onShot,
  sameShot,
  stepCamera,
  type BonePositions,
  type CameraGlide,
  type FrameInsets,
  type FrameShot,
} from '~engine/domain/framing'
import type {
  AvatarBody,
  AvatarFace,
  AvatarFrame,
  AvatarGaze,
  AvatarHands,
  AvatarMood,
  LimbPoses,
} from '~engine/schemas/avatar'
import type { DebugIdleMotion } from '~engine/schemas/debug'

const MAX_PIXEL_RATIO = 1.5
const SCENE = {
  cameraView: 'upper',
  cameraRotateEnable: false,
  cameraPanEnable: false,
  cameraZoomEnable: false,
  modelFPS: 30,
  modelMovementFactor: 0.25,
  ...STAGE_LIGHT,
  avatarIdleEyeContact: 0.5,
  avatarSpeakingEyeContact: 0.7,
} as const
const STILL = { avatarIdleHeadMove: 0, avatarSpeakingHeadMove: 0, modelMovementFactor: 0 }
const VOICE_GATE = { vadGateActiveDb: -40, vadGateInactiveDb: -60 }
const SENTENCE_GAP_MS = 150
const TURN_MS = 500
const ATTENTIVE_MS = 5000
const GLANCE_MS = 4000
const GLANCE_SIDE = 0.3
const GLANCE_UP = 0.35
const NOD_AFTER_MS = 1500
const NOD_EVERY_MS = 6000
const MOUTH_OPEN = 0.55
const MOUTH_ATTACK = 0.5
const MOUTH_RELEASE = 0.2
const MOUTH_SHUT = 0.005
const AT_REST = JSON.stringify(['rest', {}])
const WAVE_SWING_MS = 320
const HEAD_MOVE_MS = 2200
const FRAMED_BONES = [
  ...new Set([
    ...Object.values(FRAME_PART_BONES).flatMap((bones) => bones.map(({ bone }) => bone)),
    ...FRAME_HANDS.flatMap(({ hand, elbow }) => [hand, elbow]),
  ]),
]

export type TalkingHeadStatus = 'loading' | 'ready' | 'failed'

export interface TalkingHeadSource {
  avatar: TalkingHeadAvatar
  track: () => MediaStreamTrack | null
  level: () => number
  cue: () => AvatarCue
  mood: () => AvatarMood
  body: () => AvatarBody
  moments: () => PatientMoment[]
  onIdle?: (motion: DebugIdleMotion) => void
  onFrame?: (shot: FrameShot) => void
  insets?: () => FrameInsets
}

type BodyTimer = 'face' | 'gaze' | 'head' | 'hands' | 'limbs' | 'wave' | 'path' | 'frame'

interface PlannedStep extends LimbStep {
  template: PoseTemplate | null
}

interface StagedMove {
  at: number
  start: () => void
}

interface FramedBone {
  matrixWorld: { elements: ArrayLike<number> }
}

export function useTalkingHead(host: Ref<HTMLElement | null>, source: TalkingHeadSource) {
  const status = ref<TalkingHeadStatus>('loading')
  const progress = ref(0)

  let head: TalkingHead | null = null
  let context: AudioContext | null = null
  let lipsync: HeadAudio | null = null
  let input: MediaStreamAudioSourceNode | null = null
  let still = false
  let mouth = 0
  let sentenceEnded = 0
  let attentiveSince = 0
  let nodded = Number.NEGATIVE_INFINITY
  let settled = false
  let unmounted = false
  let fixed = new Map<string, number>()
  let briefFace: AvatarFace | null = null
  let briefGaze: AvatarGaze | null = null
  let focusFace: AvatarFace | null = null
  let briefHands: AvatarHands | null = null
  let briefLimbs: LimbPoses | null = null
  let posed: FramePart[] = []
  let frame: AvatarFrame = 'bust'
  let shot: FrameShot | null = null
  let glide: CameraGlide | null = null
  let arrived = true
  let insets: FrameInsets = NO_INSETS
  let rig = new Map<string, FramedBone>()
  let resizing: ResizeObserver | null = null
  let movingHead = false
  let heldStance = AT_REST
  let seenMoment = 0
  let waving: number | null = null
  let blender: PoseBlender | null = null
  let shownLimbs: LimbPoses = {}
  let shownHands: AvatarHands = 'rest'
  let staged: StagedMove | null = null
  let resizedAt = Number.NEGATIVE_INFINITY
  let reach: BonePositions = {}
  let reachUntil = 0
  const timers = new Map<BodyTimer, number>()

  function morph(key: string, value: number) {
    const target = head?.mtAvatar[key]
    if (target) Object.assign(target, { newvalue: value, needsUpdate: true })
  }

  function moveMouth(dt: number) {
    if (lipsync && input && context?.state === 'running') {
      if (mouth > 0) {
        mouth = 0
        morph('viseme_aa', 0)
      }
      lipsync.update(dt)
      return
    }
    const level = Math.min(1, Math.max(0, source.level()))
    if (level === 0 && mouth === 0) return
    mouth += (level - mouth) * (level > mouth ? MOUTH_ATTACK : MOUTH_RELEASE)
    if (mouth < MOUTH_SHUT) mouth = 0
    morph('viseme_aa', mouth * MOUTH_OPEN)
  }

  function bones(): BonePositions {
    const positions: BonePositions = {}
    for (const [name, bone] of rig) {
      const e = bone.matrixWorld.elements
      positions[name] = { x: e[12] ?? 0, y: e[13] ?? 0, z: e[14] ?? 0 }
    }
    return planned() ? { ...positions, ...reach } : positions
  }

  function planned(): boolean {
    return performance.now() < reachUntil
  }

  function track(dt: number) {
    if (!head || status.value !== 'ready' || rig.size === 0) return
    const view = { fov: head.camera.fov, aspect: head.camera.aspect, insets }
    const target = frameTarget(frame, bones(), view, posed)
    if (!target) return
    if (!sameShot(shot, target.shot)) {
      shot = target.shot
      source.onFrame?.(shot)
    }
    glide = stepCamera(glide, target, view, dt, still, planned())
    arrived = onShot(glide, target, view)
    const { x, y, z } = glide.pose
    head.cameraClock = null
    head.camera.position.set(x, y, z)
    head.controls.target.set(x, y, 0)
    head.controls.update()
  }

  function begin() {
    if (!staged) return
    const now = performance.now()
    const waiting = {
      sinceStaged: now - staged.at,
      sinceResize: now - resizedAt,
      cameraOnShot: arrived,
    }
    if (!readyToMove(waiting)) return
    const { start } = staged
    staged = null
    start()
  }

  function update(dt: number) {
    moveMouth(dt)
    track(dt)
    begin()
  }

  function later(timer: BodyTimer, ms: number, done: () => void) {
    window.clearTimeout(timers.get(timer))
    timers.set(
      timer,
      window.setTimeout(() => {
        timers.delete(timer)
        done()
      }, ms),
    )
  }

  function cancel(timer: BodyTimer) {
    window.clearTimeout(timers.get(timer))
    timers.delete(timer)
  }

  function gaze(): AvatarGaze {
    return briefGaze ?? source.body().gaze
  }

  function stance(): { hands: AvatarHands; limbs: LimbPoses } {
    const body = source.body()
    return { hands: briefHands ?? body.hands, limbs: { ...body.limbs, ...briefLimbs } }
  }

  function framing(): AvatarFrame {
    const body = source.body()
    return chooseFrame({
      hands: shownHands,
      face: focusFace ?? body.face,
      eyes: body.eyes,
      limbs: shownLimbs,
    })
  }

  function reframe() {
    if (timers.has('frame')) return
    posed = limbParts(shownLimbs)
    frame = framing()
  }

  function measure() {
    const el = host.value
    const covered = source.insets?.()
    resizedAt = performance.now()
    if (!el || !covered || el.clientWidth === 0 || el.clientHeight === 0) {
      insets = NO_INSETS
      return
    }
    insets = {
      top: covered.top / el.clientHeight,
      right: covered.right / el.clientWidth,
      bottom: covered.bottom / el.clientHeight,
      left: covered.left / el.clientWidth,
    }
  }

  function rigUp() {
    const armature = head?.armature
    rig = new Map()
    if (!armature) return
    for (const name of FRAMED_BONES) {
      const bone = armature.getObjectByName(name)
      if (bone) rig.set(name, bone)
    }
  }

  function settle() {
    if (!head || status.value !== 'ready') return
    const body = source.body()
    const next = new Map<string, number>(Object.entries(FACE_MORPHS[briefFace ?? body.face] ?? {}))
    if (body.eyes === 'closed') {
      for (const [key, value] of Object.entries(EYES_CLOSED)) next.set(key, value)
    }
    const pose = GAZE_POSES[gaze()]
    if (pose) {
      next.set('eyesRotateX', pose.eyes.x)
      next.set('eyesRotateY', pose.eyes.y)
      if (!movingHead) {
        next.set('headRotateX', pose.head.x)
        next.set('headRotateY', pose.head.y)
        next.set('bodyRotateX', 0)
        next.set('bodyRotateY', 0)
      }
    }
    for (const key of fixed.keys()) if (!next.has(key)) head.setFixedValue(key, null)
    for (const [key, value] of next) if (fixed.get(key) !== value) head.setFixedValue(key, value)
    fixed = next
    reframe()
  }

  function stopWaving() {
    cancel('wave')
    if (waving !== null) window.clearInterval(waving)
    waving = null
  }

  function wave(ms: number) {
    if (!head) return
    let swing = 0
    head.playGesture(WAVE_GESTURES[0], 0, false, ms)
    later('wave', ms, () => {
      waving = window.setInterval(() => {
        swing += 1
        head?.playGesture(WAVE_GESTURES[swing % 2] ?? WAVE_GESTURES[0], 0, false, WAVE_SWING_MS)
      }, WAVE_SWING_MS)
    })
  }

  function template(hands: AvatarHands, limbs: LimbPoses): PoseTemplate | null {
    if (!head || limbParts(limbs).length === 0) return null
    const armature = head.armature
    const preset: PoseTemplate =
      hands === 'rest'
        ? {}
        : ((head.gestureTemplates[HAND_GESTURES[hands === 'wave' ? 'raise' : hands]] ??
            {}) as PoseTemplate)
    return {
      ...withoutPosedArms(preset, limbs),
      ...limbTemplate(
        limbs,
        (name) => armature?.getObjectByName(name),
        head.poseTemplates.straight?.props ?? {},
      ),
    }
  }

  function aim(limbs: LimbPoses, steps: PlannedStep[], leadMs: number) {
    const armature = head?.armature
    const last = steps.at(-1)?.template
    reachUntil = performance.now() + leadMs + steps.reduce((sum, step) => sum + step.ms, 0)
    reach = {}
    if (!armature || !last) return
    const names = limbParts(limbs).flatMap((part) => FRAME_PART_BONES[part].map(({ bone }) => bone))
    reach = limbReach(last, (name) => armature.getObjectByName(name), armature, names)
  }

  function move(hands: AvatarHands, steps: PlannedStep[], index: number) {
    const step = steps[index]
    if (!head || !blender || !step) return
    if (steps[index + 1]) later('path', step.ms, () => move(hands, steps, index + 1))
    blender.release(step.ms)
    if (step.template) {
      head.gestureTemplates[POSE_GESTURE] = step.template
      head.playGesture(POSE_GESTURE, 0, false, step.ms)
      const straight = head.poseTemplates.straight
      if (straight && (step.limbs.left_leg || step.limbs.right_leg)) {
        head.setPoseFromTemplate(straight, step.ms)
      }
    } else if (hands === 'wave' && !still) {
      wave(step.ms)
    } else if (hands !== 'rest') {
      head.playGesture(HAND_GESTURES[hands === 'wave' ? 'raise' : hands], 0, false, step.ms)
    }
    blender.shape((alpha) => easeLimb(step.ease, alpha))
  }

  function play() {
    if (!head) return
    stopWaving()
    cancel('path')
    cancel('frame')
    staged = null
    const { hands, limbs } = stance()
    const steps = limbSteps(shownLimbs, limbs).map((step) => ({
      ...step,
      template: template(hands, step.limbs),
    }))
    const totalMs = steps.reduce((sum, step) => sum + step.ms, 0)
    shownLimbs = limbs
    shownHands = hands
    const order = moveOrder(frame, framing())
    if (order === 'move_first') {
      reach = {}
      reachUntil = 0
      move(hands, steps, 0)
      later('frame', totalMs, reframe)
      return
    }
    reframe()
    if (order === 'together') {
      aim(limbs, steps, 0)
      move(hands, steps, 0)
      return
    }
    aim(limbs, steps, MOVE_STAGING.maxLeadMs)
    staged = {
      at: performance.now(),
      start: () => {
        reachUntil = performance.now() + totalMs
        move(hands, steps, 0)
      },
    }
  }

  function hold(body: AvatarBody) {
    if (!head || status.value !== 'ready') return
    settle()
    const held = JSON.stringify([body.hands, body.limbs])
    if (held === heldStance) return
    heldStance = held
    cancel('hands')
    cancel('limbs')
    briefHands = null
    briefLimbs = null
    play()
  }

  function act(moment: PatientMoment) {
    if (!head) return
    const ms = moment.seconds * 1000
    if (moment.hands) {
      briefHands = moment.hands
      later('hands', ms, () => {
        briefHands = null
        play()
      })
    }
    if (moment.limbs) {
      briefLimbs = moment.limbs
      later('limbs', ms, () => {
        briefLimbs = null
        play()
      })
    }
    if (moment.hands || moment.limbs) play()
    if (moment.face) {
      focusFace = moment.face
      if (FACE_MORPHS[moment.face]) briefFace = moment.face
      else head.playGesture(FACE_EMOJIS[moment.face], moment.seconds)
      later('face', ms, () => {
        briefFace = null
        focusFace = null
        settle()
      })
    }
    if (moment.gaze) {
      briefGaze = moment.gaze
      later('gaze', ms, () => {
        briefGaze = null
        settle()
      })
    }
    if (moment.head) {
      movingHead = true
      head.playGesture(HEAD_GESTURES[moment.head], 0)
      later('head', HEAD_MOVE_MS, () => {
        movingHead = false
        settle()
      })
    }
    settle()
  }

  function perform(moments: PatientMoment[]) {
    if (!head || status.value !== 'ready') return
    for (const moment of moments) {
      if (moment.id <= seenMoment) continue
      seenMoment = moment.id
      act(moment)
    }
  }

  function address() {
    if (!head || still) return
    if (gaze() === 'student') head.lookAtCamera(TURN_MS)
    if (stance().hands !== 'rest' || posed.length > 0) return
    head.speakWithHands()
    source.onIdle?.('talking_hands')
  }

  function glanceAway() {
    const el = host.value
    if (!head || !el || gaze() !== 'student') return
    const rect = el.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 3
    const side = Math.random() < 0.5 ? -1 : 1
    head.lookAt(
      x + side * GLANCE_SIDE * Math.max(x, window.innerWidth - x),
      y - GLANCE_UP * Math.max(y, window.innerHeight - y),
      GLANCE_MS,
    )
    source.onIdle?.('glance')
  }

  function speak(speaking: boolean) {
    if (!head || status.value !== 'ready') return
    head.isSpeaking = speaking
    head.stateName = speaking ? 'speaking' : 'idle'
    if (!speaking) return
    attentiveSince = 0
    address()
  }

  function attend(attention: AvatarAttention, previous?: AvatarAttention) {
    if (!head || still || status.value !== 'ready' || gaze() !== 'student') return
    const now = performance.now()
    const heard = previous === 'student' && attentiveSince > 0 ? now - attentiveSince : 0
    attentiveSince = 0
    if (attention === 'student') {
      if (source.cue().speaking) return
      attentiveSince = now
      head.makeEyeContact(ATTENTIVE_MS)
      source.onIdle?.('eye_contact')
      return
    }
    if (heard >= NOD_AFTER_MS && now - nodded >= NOD_EVERY_MS && !movingHead) {
      nodded = now
      head.playGesture('yes')
      source.onIdle?.('nod')
      return
    }
    if (attention === 'away') glanceAway()
  }

  function feel(mood: AvatarMood) {
    if (head && status.value === 'ready' && head.getMood() !== mood) head.setMood(mood)
  }

  function listen(track: MediaStreamTrack | null) {
    input?.disconnect()
    input = null
    if (!track || !context || !lipsync) return
    input = context.createMediaStreamSource(new MediaStream([track]))
    input.connect(lipsync)
  }

  function unlock() {
    if (context?.state === 'suspended') context.resume().catch(() => undefined)
  }

  async function show(el: HTMLElement) {
    const { TalkingHead } = await import('@met4citizen/talkinghead')
    if (unmounted) return

    still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    context = new AudioContext()
    head = new TalkingHead(el, {
      audioCtx: context,
      lipsyncModules: [],
      ...SCENE,
      ...(still && STILL),
      modelPixelRatio: Math.min(1, MAX_PIXEL_RATIO / window.devicePixelRatio),
      update,
    })
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)

    await head.showAvatar(source.avatar, (event) => {
      if (event.lengthComputable) progress.value = event.loaded / event.total
    })
    if (unmounted) return

    Object.assign(head.gestureTemplates, BODY_GESTURES)
    blender = blendPoses(head)
    rigUp()
    measure()
    resizing = new ResizeObserver(measure)
    resizing.observe(el)
    status.value = 'ready'
    seenMoment = source.moments().at(-1)?.id ?? 0
    feel(source.mood())
    hold(source.body())
    speak(source.cue().speaking)
  }

  async function hear() {
    const { HeadAudio } = await import('@met4citizen/headaudio/dist/headaudio.min.mjs')
    if (unmounted || !context) return
    await context.audioWorklet.addModule(workletUrl)
    if (unmounted) return

    const node = new HeadAudio(context, { processorOptions: {}, parameterData: VOICE_GATE })
    await node.loadModel(modelUrl)
    if (unmounted) return

    node.onvalue = morph
    node.onended = () => {
      sentenceEnded = performance.now()
    }
    node.onstarted = () => {
      if (performance.now() - sentenceEnded > SENTENCE_GAP_MS) address()
    }
    lipsync = node
    listen(source.track())
  }

  function teardown() {
    stopWaving()
    for (const timer of timers.values()) window.clearTimeout(timer)
    timers.clear()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
    resizing?.disconnect()
    resizing = null
    rig = new Map()
    input?.disconnect()
    lipsync?.disconnect()
    head?.dispose()
    if (context && context.state !== 'closed') context.close().catch(() => undefined)
    input = null
    lipsync = null
    blender = null
    shownLimbs = {}
    shownHands = 'rest'
    staged = null
    reach = {}
    reachUntil = 0
    head = null
    context = null
  }

  onMounted(async () => {
    const el = host.value
    if (!el) return
    try {
      await show(el)
      await hear().catch(() => undefined)
    } catch {
      status.value = 'failed'
      teardown()
    } finally {
      settled = true
      if (unmounted) teardown()
    }
  })

  watch(() => source.cue().speaking, speak)
  watch(() => source.cue().attention, attend)
  watch(source.mood, feel)
  watch(source.body, hold)
  watch(source.moments, perform)
  watch(source.track, listen)

  onBeforeUnmount(() => {
    unmounted = true
    if (settled) teardown()
  })

  return { status, progress }
}
