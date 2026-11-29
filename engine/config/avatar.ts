import type {
  AvatarFace,
  BodyPace,
  FingerName,
  AvatarFrame,
  AvatarGaze,
  AvatarHands,
  AvatarHeadMove,
  AvatarMood,
  HeadAngle,
  LimbDirection,
  LimbHand,
  LimbPalm,
  LimbSide,
  Torso,
} from '../schemas/avatar'
import type { Range } from '../schemas/range'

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
  'Move your face and body. The student sees your face and upper body, and the view widens to keep your arms and legs in sight when you move them. ' +
  'Call this whenever the student asks you to do something physical, such as smile, close or open your eyes, look somewhere, nod, show your hands, or lift, stretch or bend an arm or leg, ' +
  'and in the same reply say your words. The call returns at once and the movement plays while you keep talking, so never wait for it. ' +
  'Put everything one request asks for into a single call: "lift both arms" is one limbs entry with both_arms, ' +
  '"hold your arms straight out in front of you, palms up" is both_arms with raise 90, direction front and palm up. Set only the parts that change. ' +
  'To copy an exact pose, use the number fields: heading for the exact direction of a limb, rotation for where a bent forearm points, wrist, every finger with fingers and spread, shrug, and head_angle and torso for your head and upper body. ' +
  'Examples: "hands up" is both_arms with raise 90, direction side, bend 90 and rotation 90. A peace sign is right_arm with raise 150, bend 30, palm forward and fingers thumb 100, index 0, middle 0, ring 100, pinky 100 with spread 50. ' +
  'Three fingers up is fingers thumb 100, index 0, middle 0, ring 0, pinky 100. A head tilted to your left is head_angle tilt 20; leaning towards the student is torso lean 20. ' +
  'Without hold you keep the position for seconds and then relax on your own; "lift both arms for ten seconds" is both_arms with raise 180 and seconds 10. ' +
  'For examination positions the student wants you to keep, such as a drift test or a range of motion test, set hold to true and keep it until they let you relax. ' +
  'When the student says stop, enough or put it down, call again at once and lower or relax that part: raise 0 for a limb, hands rest, face relaxed, gaze student. That also ends a timed movement early. ' +
  'Pick a pace that fits how the patient feels. The result tells you what your body looks like now and when it relaxes on its own.'

export const BODY_MOMENT_SECONDS = 4

export const BODY_MOMENT_LIMITS = { min: 1, max: 120 } as const

export const BODY_PACE_FACTORS: Record<BodyPace, number> = { slow: 1.7, normal: 1, quick: 0.65 }

export const BODY_PACE_ORDER: readonly BodyPace[] = ['quick', 'normal', 'slow']

export type LimbKind = 'arm' | 'leg'

export interface LimbLimit {
  raise: readonly (readonly [heading: number, raise: number])[]
  heading: Range
  bend: number
  rotation: Range
}

export const LIMB_LIMITS: Record<LimbKind, LimbLimit> = {
  arm: {
    raise: [
      [-40, 130],
      [0, 180],
      [90, 180],
      [180, 60],
    ],
    heading: { min: -60, max: 180 },
    bend: 150,
    rotation: { min: -70, max: 90 },
  },
  leg: {
    raise: [
      [-40, 30],
      [0, 120],
      [45, 90],
      [90, 45],
      [180, 30],
    ],
    heading: { min: -30, max: 180 },
    bend: 140,
    rotation: { min: -40, max: 45 },
  },
}

export const WRIST_LIMITS: Range = { min: -80, max: 70 }

export const SHRUG_MAX_DEGREES = 25

export const RELAXED_CURL = 25

export const HAND_CURLS: Record<LimbHand, Record<FingerName, number>> = {
  relaxed: {
    thumb: RELAXED_CURL,
    index: RELAXED_CURL,
    middle: RELAXED_CURL,
    ring: RELAXED_CURL,
    pinky: RELAXED_CURL,
  },
  open: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
  fist: { thumb: 100, index: 100, middle: 100, ring: 100, pinky: 100 },
  point: { thumb: 100, index: 0, middle: 100, ring: 100, pinky: 100 },
  thumbs_up: { thumb: 0, index: 100, middle: 100, ring: 100, pinky: 100 },
}

export const CURL_LEVELS = [
  { below: 20, label: 'straight' },
  { below: 70, label: 'half bent' },
  { below: 101, label: 'curled' },
] as const

export const LIMB_MOTION = {
  minMs: 600,
  maxMs: 1400,
  startMs: 450,
  msPerDegree: 4.5,
  viaAbove: 120,
  viaRaise: 90,
} as const

export const LIMB_DIRECTION_DEGREES: Record<LimbDirection, number> = {
  front: 0,
  diagonal: 45,
  side: 90,
  across: -40,
  back: 180,
}

export const LIMB_KINDS: Record<LimbSide, LimbKind> = {
  left_arm: 'arm',
  right_arm: 'arm',
  left_leg: 'leg',
  right_leg: 'leg',
}

export const LIMB_LABELS: Record<LimbSide, string> = {
  left_arm: 'left arm',
  right_arm: 'right arm',
  left_leg: 'left leg',
  right_leg: 'right leg',
}

export const LIMB_PAIRS = [
  { pair: 'both arms', sides: ['left_arm', 'right_arm'] },
  { pair: 'both legs', sides: ['left_leg', 'right_leg'] },
] as const

export const HEAD_ANGLE_LIMITS: Record<keyof HeadAngle, Range> = {
  turn: { min: -70, max: 70 },
  tilt: { min: -40, max: 40 },
  bow: { min: -40, max: 45 },
}

export const TORSO_LIMITS: Record<keyof Torso, Range> = {
  lean: { min: -20, max: 35 },
  side: { min: -12, max: 12 },
  twist: { min: -40, max: 40 },
}

export interface AngleLabel {
  verb: string
  plus: string
  minus: string
}

export const HEAD_ANGLE_LABELS: Record<keyof HeadAngle, AngleLabel> = {
  turn: { verb: 'turned', plus: 'to your left', minus: 'to your right' },
  tilt: { verb: 'tilted', plus: 'to your left', minus: 'to your right' },
  bow: { verb: 'tipped', plus: 'forward, chin down', minus: 'back, chin up' },
}

export const TORSO_LABELS: Record<keyof Torso, AngleLabel> = {
  lean: { verb: 'leaning', plus: 'forward', minus: 'back' },
  side: { verb: 'bent', plus: 'to your left', minus: 'to your right' },
  twist: { verb: 'turned', plus: 'to your left', minus: 'to your right' },
}

export const BODY_ROTATE_SPINE = {
  x: 1 / 2 + 1 / 8 + 1 / 24,
  y: 1 / 2 + 1 / 2 + 1 / 4,
  z: 1 / 12 + 1 / 12 + 1 / 24,
} as const

export const LIMB_DIRECTION_LABELS: Record<LimbDirection, string> = {
  front: 'to the front',
  diagonal: 'diagonally forward and out',
  side: 'out to the side',
  across: 'across your body',
  back: 'backwards',
}

export const LIMB_JOINT_LABELS: Record<LimbKind, { one: string; both: string }> = {
  arm: { one: 'elbow', both: 'elbows' },
  leg: { one: 'knee', both: 'knees' },
}

export const LIMB_HAND_LABELS: Record<LimbHand, { one: string; both: string } | null> = {
  relaxed: null,
  open: { one: 'hand open', both: 'hands open' },
  fist: { one: 'hand in a fist', both: 'hands in fists' },
  point: { one: 'index finger pointing', both: 'index fingers pointing' },
  thumbs_up: { one: 'thumb up', both: 'thumbs up' },
}

export const LIMB_PALM_LABELS: Record<LimbPalm, { one: string; both: string }> = {
  down: { one: 'palm down', both: 'palms down' },
  up: { one: 'palm up', both: 'palms up' },
  inward: { one: 'palm facing inward', both: 'palms facing each other' },
  forward: { one: 'palm facing forward', both: 'palms facing forward' },
}

export type FramePart =
  | 'head'
  | 'shoulders'
  | 'left_hand'
  | 'right_hand'
  | 'left_arm'
  | 'right_arm'
  | 'left_leg'
  | 'right_leg'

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
  left_arm: [
    { bone: 'LeftForeArm', radius: 0.07 },
    { bone: 'LeftHand', radius: 0.07 },
    { bone: 'LeftHandMiddle3', radius: 0.04 },
    { bone: 'LeftHandIndex3', radius: 0.04 },
  ],
  right_arm: [
    { bone: 'RightForeArm', radius: 0.07 },
    { bone: 'RightHand', radius: 0.07 },
    { bone: 'RightHandMiddle3', radius: 0.04 },
    { bone: 'RightHandIndex3', radius: 0.04 },
  ],
  left_leg: [
    { bone: 'LeftUpLeg', radius: 0.1 },
    { bone: 'LeftLeg', radius: 0.08 },
    { bone: 'LeftFoot', radius: 0.07 },
    { bone: 'LeftToeBase', radius: 0.06 },
  ],
  right_leg: [
    { bone: 'RightUpLeg', radius: 0.1 },
    { bone: 'RightLeg', radius: 0.08 },
    { bone: 'RightFoot', radius: 0.07 },
    { bone: 'RightToeBase', radius: 0.06 },
  ],
}

export const LIMB_FRAME_PARTS: Record<LimbSide, FramePart> = {
  left_arm: 'left_arm',
  right_arm: 'right_arm',
  left_leg: 'left_leg',
  right_leg: 'right_leg',
}

export const FRAME_HANDS = [
  { part: 'left_hand', arm: 'left_arm', hand: 'LeftHand', elbow: 'LeftForeArm' },
  { part: 'right_hand', arm: 'right_arm', hand: 'RightHand', elbow: 'RightForeArm' },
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
  full: { parts: ['head', 'shoulders', 'left_leg', 'right_leg'], hands: true, pad: 0.05 },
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
  farthest: 26,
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

export const SPOTLIGHT_FRAMES: readonly AvatarFrame[] = ['raised', 'waist', 'full']

export const SPOTLIGHT_TIMING = { lingerMs: 600, minMs: 2400 } as const

export const FRAME_REACH: Record<AvatarFrame, number> = {
  face: 0,
  bust: 1,
  chest: 2,
  raised: 3,
  waist: 3,
  full: 4,
}

export const MOVE_STAGING = { minLeadMs: 250, quietMs: 150, maxLeadMs: 1800 } as const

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
  'The student can see your face and upper body, and more of you when you move your arms or legs. ' +
  `Whenever the student asks you to do something physical, such as smile, close or open your eyes, look somewhere, nod, show your hands, or move an arm or leg, call the ${BODY_TOOL_NAME} tool and say your words in the same reply. ` +
  'Never only say that you are doing it. Put everything one request asks for into the same call. ' +
  'On your own, use it rarely and only when the patient would really react, for example wincing at sudden pain. ' +
  'Held things stay until you change them: if you closed your eyes, they stay closed until you open them, and you open them as soon as the student says so. The same goes for arms and legs you hold up. ' +
  'Timed movements end on their own after their seconds, and you end any movement early as soon as the student asks you to stop. Keep talking normally while you move. ' +
  'When you copy the student, match their angles, fingers, head and upper body as closely as you can with the number fields. ' +
  `The ${BODY_TOOL_NAME} result tells you what your body looks like now, including anything you could not do. Never describe your movements in words.`
