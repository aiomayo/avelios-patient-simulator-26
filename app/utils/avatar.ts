import type { TalkingHeadAvatar } from '@met4citizen/talkinghead'
import type {
  Avatar,
  AvatarFace,
  AvatarGaze,
  AvatarHands,
  AvatarHeadMove,
  AvatarRig,
} from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'

type RigPreset = Pick<TalkingHeadAvatar, 'retarget' | 'baseline'>

const RIG_PRESETS: Record<AvatarRig, RigPreset> = {
  avaturn: {
    retarget: {
      Hips: { y: 0.03 },
      Spine: { y: 0.02 },
      Spine1: { y: 0.02, z: 0.01 },
      Spine2: { y: 0.02, z: 0.01 },
      Neck: { z: 0.02, y: 0.01 },
      Head: { z: 0.02 },
      LeftShoulder: { rx: -0.5 },
      RightShoulder: { rx: -0.5 },
      scaleToHipsLevel: 1,
    },
    baseline: { headRotateX: -0.05, eyeBlinkLeft: 0.15, eyeBlinkRight: 0.15 },
  },
  avatarsdk: {
    retarget: {
      Neck: { z: -0.01, rx: -0.15 },
      Neck1: { z: -0.01, rx: -0.15 },
      Neck2: { z: -0.01, rx: -0.15 },
      LeftShoulder: { rz: -0.3 },
      RightShoulder: { rz: 0.3 },
      scaleToEyesLevel: 1,
      origin: { y: -0.1 },
    },
    baseline: { headRotateX: -0.04, eyeBlinkLeft: 0.05, eyeBlinkRight: 0.05 },
  },
  mpfb: {
    baseline: { headRotateX: -0.01, eyeBlinkLeft: 0.05, eyeBlinkRight: 0.05 },
  },
}

export const STAGE_LIGHT = {
  lightAmbientIntensity: 0.9,
  lightDirectColor: 0xffe9d6,
  lightDirectIntensity: 12,
} as const

export function avatarUrl(model: string): string {
  return `/avatars/${model}`
}

export function talkingHeadAvatar(avatar: Avatar, sex: CaseSummary['sex']): TalkingHeadAvatar {
  return {
    url: avatarUrl(avatar.model),
    body: sex === 'male' ? 'M' : 'F',
    avatarMood: avatar.mood,
    ...RIG_PRESETS[avatar.rig],
  }
}

type Rotation = number | number[]

export type GestureTemplate = Record<string, { x: Rotation; y: Rotation; z: Rotation }>

export interface GazePose {
  head: { x: number; y: number }
  eyes: { x: number; y: number }
}

export const FACE_MORPHS: Partial<Record<AvatarFace, Record<string, number>>> = {
  relaxed: {},
  smile: {
    mouthSmileLeft: 0.6,
    mouthSmileRight: 0.6,
    cheekSquintLeft: 0.35,
    cheekSquintRight: 0.35,
    eyeSquintLeft: 0.25,
    eyeSquintRight: 0.25,
  },
  grin: {
    mouthSmileLeft: 0.9,
    mouthSmileRight: 0.9,
    mouthUpperUpLeft: 0.35,
    mouthUpperUpRight: 0.35,
    cheekSquintLeft: 0.6,
    cheekSquintRight: 0.6,
    eyeSquintLeft: 0.5,
    eyeSquintRight: 0.5,
    browInnerUp: 0.2,
  },
  frown: {
    browDownLeft: 0.6,
    browDownRight: 0.6,
    browInnerUp: 0.2,
    mouthFrownLeft: 0.7,
    mouthFrownRight: 0.7,
    mouthPressLeft: 0.3,
    mouthPressRight: 0.3,
  },
  cry: {
    browInnerUp: 1,
    eyeSquintLeft: 0.7,
    eyeSquintRight: 0.7,
    mouthFrownLeft: 0.9,
    mouthFrownRight: 0.9,
    mouthUpperUpLeft: 0.4,
    mouthUpperUpRight: 0.4,
    mouthPucker: 0.3,
  },
  wince: {
    browDownLeft: 0.9,
    browDownRight: 0.9,
    eyeSquintLeft: 1,
    eyeSquintRight: 1,
    cheekSquintLeft: 0.6,
    cheekSquintRight: 0.6,
    noseSneerLeft: 0.6,
    noseSneerRight: 0.6,
    mouthStretchLeft: 0.6,
    mouthStretchRight: 0.6,
  },
  surprised: {
    browInnerUp: 0.9,
    browOuterUpLeft: 0.8,
    browOuterUpRight: 0.8,
    eyeWideLeft: 0.7,
    eyeWideRight: 0.7,
    mouthFunnel: 0.25,
  },
  thinking: {
    browDownLeft: 0.45,
    browInnerUp: 0.35,
    browOuterUpRight: 0.3,
    eyeSquintLeft: 0.3,
    eyeSquintRight: 0.2,
    mouthPressLeft: 0.35,
    mouthPressRight: 0.35,
    mouthRollLower: 0.25,
    mouthLeft: 0.2,
  },
}

export const FACE_EMOJIS: Record<AvatarFace, string> = {
  relaxed: '🙂',
  smile: '😊',
  grin: '😁',
  laugh: '😂',
  frown: '☹️',
  cry: '😭',
  wince: '😬',
  surprised: '😳',
  thinking: '🤔',
  wink: '😉',
  eye_roll: '🙄',
}

export const EYES_CLOSED: Record<string, number> = {
  eyeBlinkLeft: 1,
  eyeBlinkRight: 1,
  eyesClosed: 0,
}

export const GAZE_POSES: Record<AvatarGaze, GazePose | null> = {
  student: null,
  away: { head: { x: -0.05, y: -0.3 }, eyes: { x: -0.1, y: -0.5 } },
  up: { head: { x: -0.22, y: 0 }, eyes: { x: -0.6, y: 0 } },
  down: { head: { x: 0.3, y: 0 }, eyes: { x: 0.5, y: 0 } },
  left: { head: { x: 0, y: 0.4 }, eyes: { x: 0, y: 0.6 } },
  right: { head: { x: 0, y: -0.4 }, eyes: { x: 0, y: -0.6 } },
}

export const HEAD_GESTURES: Record<AvatarHeadMove, string> = {
  nod: 'yes',
  shake: 'no',
}

export const SHOW_GESTURE = 'vip-show'
export const WAVE_GESTURES = ['vip-wave-out', 'vip-wave-in'] as const

export const HAND_GESTURES: Record<Exclude<AvatarHands, 'rest' | 'wave'>, string> = {
  show: SHOW_GESTURE,
  raise: 'handup',
  point: 'index',
  thumbs_up: 'thumbup',
  thumbs_down: 'thumbdown',
  ok: 'ok',
  shrug: 'shrug',
  pray: 'namaste',
}

const OPEN_HAND: GestureTemplate = {
  'LeftHandThumb1.rotation': { x: 0.745, y: -0.526, z: 0.604 },
  'LeftHandThumb2.rotation': { x: -0.107, y: -0.01, z: -0.142 },
  'LeftHandThumb3.rotation': { x: 0, y: 0.001, z: 0 },
  'LeftHandIndex1.rotation': { x: -0.126, y: -0.035, z: -0.087 },
  'LeftHandIndex2.rotation': { x: 0.255, y: 0.007, z: -0.085 },
  'LeftHandIndex3.rotation': { x: 0, y: 0, z: 0 },
  'LeftHandMiddle1.rotation': { x: -0.019, y: -0.128, z: -0.082 },
  'LeftHandMiddle2.rotation': { x: 0.233, y: 0.019, z: -0.074 },
  'LeftHandMiddle3.rotation': { x: 0, y: 0, z: 0 },
  'LeftHandRing1.rotation': { x: 0.005, y: -0.241, z: -0.122 },
  'LeftHandRing2.rotation': { x: 0.261, y: 0.021, z: -0.076 },
  'LeftHandRing3.rotation': { x: 0, y: 0, z: 0 },
  'LeftHandPinky1.rotation': { x: 0.059, y: -0.336, z: -0.2 },
  'LeftHandPinky2.rotation': { x: 0.153, y: 0.019, z: 0.001 },
  'LeftHandPinky3.rotation': { x: 0, y: 0, z: 0 },
}

function raisedHand(foreArm: { y: number }, hand: { z: number }): GestureTemplate {
  return {
    'LeftShoulder.rotation': { x: 1.75, y: 0.3, z: -1.4 },
    'LeftArm.rotation': { x: 1.6, y: -0.5, z: 1.1 },
    'LeftForeArm.rotation': { x: -0.815, y: foreArm.y, z: 1.575 },
    'LeftHand.rotation': { x: -0.529, y: -0.2, z: hand.z },
    ...OPEN_HAND,
  }
}

function negate(value: Rotation): Rotation {
  if (!Array.isArray(value)) return -value
  const [min = 0, max = 0, ...rest] = value
  return [-max, -min, ...rest]
}

export function withBothHands(template: GestureTemplate): GestureTemplate {
  const both: GestureTemplate = { ...template }
  for (const [key, rotation] of Object.entries(template)) {
    if (!key.startsWith('Left')) continue
    both[`Right${key.slice(4)}`] = { x: rotation.x, y: negate(rotation.y), z: negate(rotation.z) }
  }
  return both
}

export const BODY_GESTURES: Record<string, GestureTemplate> = {
  [SHOW_GESTURE]: withBothHands(raisedHand({ y: -0.2 }, { z: 0.022 })),
  [WAVE_GESTURES[0]]: raisedHand({ y: -0.55 }, { z: 0.35 }),
  [WAVE_GESTURES[1]]: raisedHand({ y: 0.15 }, { z: -0.35 }),
}
