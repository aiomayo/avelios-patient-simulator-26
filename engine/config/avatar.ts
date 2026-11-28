import type {
  AvatarFace,
  AvatarFrame,
  AvatarGaze,
  AvatarHands,
  AvatarHeadMove,
  AvatarMood,
} from '../schemas/avatar'

export const EXPRESSION_MOODS: Record<string, AvatarMood> = {
  angry: 'angry',
  sad: 'sad',
  anxious: 'fear',
  happy: 'happy',
  excited: 'happy',
  playful: 'happy',
  hopeful: 'happy',
  empathetic: 'love',
  curious: 'neutral',
}

export const AVATAR_MODEL_MAX_MB = 32

export const AVATAR_MODEL_EXTENSION = '.glb'

const SIDES = ['Left', 'Right'] as const

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const

export const AVATAR_MODEL_BONES: readonly string[] = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  ...SIDES.flatMap((side) => [
    `${side}Eye`,
    `${side}Shoulder`,
    `${side}Arm`,
    `${side}ForeArm`,
    `${side}Hand`,
    `${side}UpLeg`,
    `${side}Leg`,
    `${side}Foot`,
    `${side}ToeBase`,
    ...FINGERS.flatMap((finger) => [1, 2, 3].map((joint) => `${side}Hand${finger}${joint}`)),
  ]),
]

export const AVATAR_MODEL_SHAPES: readonly string[] = [
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'jawOpen',
  'mouthSmileLeft',
  'mouthSmileRight',
  ...['aa', 'E', 'I', 'O', 'U', 'PP', 'SS', 'TH', 'DD', 'FF', 'kk', 'nn', 'RR', 'CH'].map(
    (viseme) => `viseme_${viseme}`,
  ),
]

export const AVATAR_MODEL_LISTED = 3

export const GAZE_LIMITS = {
  yaw: 0.6,
  pitch: 0.32,
} as const

export const BODY_TOOL_NAME = 'move_body'

export const BODY_TOOL_DESCRIPTION =
  'Move your face and body. The student sees your face and upper body. ' +
  'Call this whenever the student asks you to do something physical, such as smile, close or open your eyes, look somewhere, nod, or show your hands, ' +
  'and in the same reply say your words. Set only the parts that change. ' +
  'The result tells you what your body looks like now.'

export const BODY_MOMENT_SECONDS = 3

export type FramePart = 'head' | 'shoulders' | 'left_hand' | 'right_hand'

export interface FrameBone {
  bone: string
  radius: number
}

export const FRAME_PART_BONES: Record<FramePart, readonly FrameBone[]> = {
  head: [
    { bone: 'LeftEye', radius: 0.17 },
    { bone: 'RightEye', radius: 0.17 },
  ],
  shoulders: [
    { bone: 'LeftArm', radius: 0.09 },
    { bone: 'RightArm', radius: 0.09 },
  ],
  left_hand: [
    { bone: 'LeftHand', radius: 0.07 },
    { bone: 'LeftHandMiddle3', radius: 0.04 },
    { bone: 'LeftHandIndex3', radius: 0.04 },
  ],
  right_hand: [
    { bone: 'RightHand', radius: 0.07 },
    { bone: 'RightHandMiddle3', radius: 0.04 },
    { bone: 'RightHandIndex3', radius: 0.04 },
  ],
}

export const FRAME_HANDS = [
  { part: 'left_hand', hand: 'LeftHand', elbow: 'LeftForeArm' },
  { part: 'right_hand', hand: 'RightHand', elbow: 'RightForeArm' },
] as const

export const HAND_IN_USE_DROP = 0.12

export interface FrameFit {
  parts: readonly FramePart[]
  hands: boolean
  pad: number
}

export const FRAME_FITS: Record<AvatarFrame, FrameFit> = {
  face: { parts: ['head'], hands: false, pad: 0.12 },
  bust: { parts: ['head', 'shoulders'], hands: false, pad: 0.07 },
  chest: { parts: ['head', 'shoulders'], hands: true, pad: 0.06 },
  raised: { parts: ['head', 'shoulders'], hands: true, pad: 0.06 },
  waist: { parts: ['head', 'shoulders'], hands: true, pad: 0.06 },
}

export const FRAME_MOTION = {
  catchUpMs: 220,
  glideMs: 650,
  aimMs: 1200,
  holdMs: 900,
  edge: 0.25,
  driftShift: 0.06,
  driftZoom: 0.08,
  settleShift: 0.004,
  settleZoom: 0.004,
  nearest: 2,
  farthest: 20,
} as const

export const HANDS_FRAMES: Record<AvatarHands, AvatarFrame> = {
  rest: 'bust',
  show: 'raised',
  raise: 'raised',
  wave: 'raised',
  point: 'chest',
  thumbs_up: 'chest',
  thumbs_down: 'chest',
  ok: 'chest',
  shrug: 'waist',
  pray: 'chest',
}

export const CLOSE_UP_FACES: readonly AvatarFace[] = ['wink', 'eye_roll', 'cry']

export const HOLDABLE_FACES: readonly AvatarFace[] = [
  'relaxed',
  'smile',
  'grin',
  'frown',
  'cry',
  'wince',
  'surprised',
  'thinking',
]

export const HOLDABLE_HANDS: readonly AvatarHands[] = [
  'rest',
  'show',
  'raise',
  'point',
  'thumbs_up',
  'thumbs_down',
  'ok',
  'shrug',
  'pray',
]

export const FACE_LABELS: Record<AvatarFace, string> = {
  relaxed: 'relaxed',
  smile: 'smiling',
  grin: 'grinning',
  laugh: 'laughing',
  frown: 'frowning',
  cry: 'crying',
  wince: 'wincing',
  surprised: 'surprised',
  thinking: 'thoughtful',
  wink: 'winking',
  eye_roll: 'rolling your eyes',
}

export const GAZE_LABELS: Record<AvatarGaze, string> = {
  student: 'looking at the student',
  away: 'looking away',
  up: 'looking up',
  down: 'looking down',
  left: 'looking to your left',
  right: 'looking to your right',
}

export const HANDS_LABELS: Record<AvatarHands, string> = {
  rest: 'hands resting',
  show: 'both hands held up, palms to the student',
  raise: 'one hand raised',
  wave: 'waving',
  point: 'pointing',
  thumbs_up: 'thumbs up',
  thumbs_down: 'thumbs down',
  ok: 'making an OK sign',
  shrug: 'shrugging',
  pray: 'hands pressed together',
}

export const HEAD_LABELS: Record<AvatarHeadMove, string> = {
  nod: 'nodding',
  shake: 'shaking your head',
}

export const BODY_RULE =
  'The student can see your face and upper body. ' +
  `Whenever the student asks you to do something physical, such as smile, close or open your eyes, look somewhere, nod, or show your hands, call the ${BODY_TOOL_NAME} tool and say your words in the same reply. ` +
  'Never only say that you are doing it. ' +
  'On your own, use it rarely and only when the patient would really react, for example wincing at sudden pain. ' +
  'Held things stay until you change them: if you closed your eyes, they stay closed until you open them, and you open them as soon as the student says so. ' +
  `The ${BODY_TOOL_NAME} result tells you what your body looks like now. Never describe your movements in words.`
