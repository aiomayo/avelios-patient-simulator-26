import type { TalkingHeadAvatar } from '@met4citizen/talkinghead'
import {
  FINGER_NAMES,
  type Avatar,
  type AvatarFace,
  type AvatarGaze,
  type AvatarHands,
  type AvatarHeadMove,
  type AvatarRig,
  type FingerName,
  type LimbHand,
} from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'
import type { HandCurls } from '~engine/domain/limbs'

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
export const POSE_GESTURE = 'vip-pose'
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

export const ELEVATED_SHOULDER = { x: 1.75, y: 0.3, z: -1.4 }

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

const TUCKED_THUMB: GestureTemplate = {
  'LeftHandThumb1.rotation': { x: 0.579, y: 0.228, z: 0.363 },
  'LeftHandThumb2.rotation': { x: -0.027, y: -0.04, z: -0.662 },
  'LeftHandThumb3.rotation': { x: 0, y: 0.001, z: 0 },
}

const RAISED_THUMB: GestureTemplate = {
  'LeftHandThumb1.rotation': { x: 0.208, y: -0.189, z: 0.685 },
  'LeftHandThumb2.rotation': { x: 0.129, y: -0.285, z: -0.163 },
  'LeftHandThumb3.rotation': { x: -0.047, y: 0.068, z: 0.401 },
}

const CURLED_FINGERS: GestureTemplate = {
  'LeftHandIndex1.rotation': { x: 1.412, y: -0.102, z: -0.152 },
  'LeftHandIndex2.rotation': { x: 1.903, y: -0.16, z: -0.114 },
  'LeftHandIndex3.rotation': { x: 0.535, y: -0.017, z: -0.062 },
  'LeftHandMiddle1.rotation': { x: 1.424, y: -0.103, z: -0.12 },
  'LeftHandMiddle2.rotation': { x: 1.919, y: -0.162, z: -0.114 },
  'LeftHandMiddle3.rotation': { x: 0.44, y: -0.012, z: -0.051 },
  'LeftHandRing1.rotation': { x: 1.619, y: -0.127, z: -0.053 },
  'LeftHandRing2.rotation': { x: 1.898, y: -0.16, z: -0.115 },
  'LeftHandRing3.rotation': { x: 0.262, y: -0.004, z: -0.031 },
  'LeftHandPinky1.rotation': { x: 1.661, y: -0.131, z: -0.016 },
  'LeftHandPinky2.rotation': { x: 1.715, y: -0.067, z: -0.13 },
  'LeftHandPinky3.rotation': { x: 0.627, y: -0.023, z: -0.071 },
}

const POINTING_FINGERS: GestureTemplate = {
  'LeftHandIndex1.rotation': { x: 0, y: -0.105, z: 0.225 },
  'LeftHandIndex2.rotation': { x: 0.256, y: -0.103, z: -0.213 },
  'LeftHandIndex3.rotation': { x: 0, y: 0, z: 0 },
  'LeftHandMiddle1.rotation': { x: 1.453, y: 0.07, z: 0.021 },
  'LeftHandMiddle2.rotation': { x: 1.599, y: 0.062, z: 0.07 },
  'LeftHandMiddle3.rotation': { x: 0, y: 0, z: 0 },
  'LeftHandRing1.rotation': { x: 1.528, y: -0.073, z: 0.052 },
  'LeftHandRing2.rotation': { x: 1.386, y: 0.044, z: 0.053 },
  'LeftHandRing3.rotation': { x: 0, y: 0, z: 0 },
  'LeftHandPinky1.rotation': { x: 1.65, y: -0.204, z: 0.031 },
  'LeftHandPinky2.rotation': { x: 1.302, y: 0.071, z: 0.085 },
  'LeftHandPinky3.rotation': { x: 0, y: 0, z: 0 },
}

export const HAND_SHAPES: Record<LimbHand, GestureTemplate> = {
  relaxed: {},
  open: OPEN_HAND,
  fist: { ...CURLED_FINGERS, ...TUCKED_THUMB },
  point: { ...POINTING_FINGERS, ...TUCKED_THUMB },
  thumbs_up: { ...CURLED_FINGERS, ...RAISED_THUMB },
}

const SPREAD_RADIANS: Record<Exclude<FingerName, 'thumb'>, number> = {
  index: 0.25,
  middle: 0,
  ring: -0.2,
  pinky: -0.4,
}

function angle(value: Rotation | undefined): number {
  if (value === undefined) return 0
  return Array.isArray(value) ? (value[0] ?? 0) : value
}

function blend(
  from: GestureTemplate,
  to: GestureTemplate,
  key: string,
  share: number,
  spread = 0,
): GestureTemplate[string] {
  const a = from[key]
  const b = to[key]
  const mix = (axis: 'x' | 'y' | 'z') =>
    angle(a?.[axis]) + (angle(b?.[axis]) - angle(a?.[axis])) * share
  return { x: mix('x'), y: mix('y'), z: mix('z') + spread }
}

export function fingerTemplate({ curls, spread, thumbUp }: HandCurls): GestureTemplate {
  const template: GestureTemplate = {}
  for (const finger of FINGER_NAMES) {
    const name = finger.charAt(0).toUpperCase() + finger.slice(1)
    const share = curls[finger] / 100
    for (const joint of [1, 2, 3]) {
      const key = `LeftHand${name}${joint}.rotation`
      if (finger === 'thumb') {
        template[key] = thumbUp ? RAISED_THUMB[key]! : blend(OPEN_HAND, TUCKED_THUMB, key, share)
      } else {
        const splay = joint === 1 ? SPREAD_RADIANS[finger] * (spread / 100) : 0
        template[key] = blend(OPEN_HAND, CURLED_FINGERS, key, share, splay)
      }
    }
  }
  return template
}

function raisedHand(foreArm: { y: number }, hand: { z: number }): GestureTemplate {
  return {
    'LeftShoulder.rotation': ELEVATED_SHOULDER,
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

export function mirrored(template: GestureTemplate): GestureTemplate {
  const right: GestureTemplate = {}
  for (const [key, rotation] of Object.entries(template)) {
    if (!key.startsWith('Left')) continue
    right[`Right${key.slice(4)}`] = { x: rotation.x, y: negate(rotation.y), z: negate(rotation.z) }
  }
  return right
}

export function withBothHands(template: GestureTemplate): GestureTemplate {
  return { ...template, ...mirrored(template) }
}

export const BODY_GESTURES: Record<string, GestureTemplate> = {
  [SHOW_GESTURE]: withBothHands(raisedHand({ y: -0.2 }, { z: 0.022 })),
  [WAVE_GESTURES[0]]: raisedHand({ y: -0.55 }, { z: 0.35 }),
  [WAVE_GESTURES[1]]: raisedHand({ y: 0.15 }, { z: -0.35 }),
}
