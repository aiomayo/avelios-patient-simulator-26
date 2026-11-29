import { z } from 'zod'

export const AVATAR_MOODS = [
  'neutral',
  'happy',
  'angry',
  'sad',
  'fear',
  'disgust',
  'love',
  'sleep',
] as const

export const AVATAR_RIGS = ['avaturn', 'avatarsdk', 'mpfb'] as const

export const AVATAR_FACES = [
  'relaxed',
  'smile',
  'grin',
  'laugh',
  'frown',
  'cry',
  'wince',
  'surprised',
  'thinking',
  'wink',
  'eye_roll',
] as const

export const AVATAR_EYES = ['open', 'closed'] as const

export const AVATAR_GAZES = ['student', 'away', 'up', 'down', 'left', 'right'] as const

export const AVATAR_HEAD_MOVES = ['nod', 'shake'] as const

export const AVATAR_HANDS = [
  'rest',
  'show',
  'raise',
  'wave',
  'point',
  'thumbs_up',
  'thumbs_down',
  'ok',
  'shrug',
  'pray',
] as const

export const AVATAR_FRAMES = ['bust', 'face', 'chest', 'raised', 'waist', 'full'] as const

export const AVATAR_LIMBS = [
  'left_arm',
  'right_arm',
  'both_arms',
  'left_leg',
  'right_leg',
  'both_legs',
] as const

export const LIMB_SIDES = ['left_arm', 'right_arm', 'left_leg', 'right_leg'] as const

export const LIMB_DIRECTIONS = ['front', 'diagonal', 'side', 'across', 'back'] as const

export const LIMB_HANDS = ['relaxed', 'open', 'fist', 'point', 'thumbs_up'] as const

export const LIMB_PALMS = ['down', 'up', 'inward', 'forward'] as const

export const BODY_PACES = ['slow', 'normal', 'quick'] as const

export const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const

export const AvatarMoodSchema = z.enum(AVATAR_MOODS)

export const AvatarFrameSchema = z.enum(AVATAR_FRAMES)

export const AvatarRigSchema = z.enum(AVATAR_RIGS)

export const AvatarFaceSchema = z.enum(AVATAR_FACES)

export const AvatarEyesSchema = z.enum(AVATAR_EYES)

export const AvatarGazeSchema = z.enum(AVATAR_GAZES)

export const AvatarHeadMoveSchema = z.enum(AVATAR_HEAD_MOVES)

export const AvatarHandsSchema = z.enum(AVATAR_HANDS)

export const AvatarLimbSchema = z.enum(AVATAR_LIMBS)

export const LimbSideSchema = z.enum(LIMB_SIDES)

export const LimbDirectionSchema = z.enum(LIMB_DIRECTIONS)

export const LimbHandSchema = z.enum(LIMB_HANDS)

export const LimbPalmSchema = z.enum(LIMB_PALMS)

export const BodyPaceSchema = z.enum(BODY_PACES)

export const FingerNameSchema = z.enum(FINGER_NAMES)

const curl = z.number().min(0).max(100)

export const FingerCurlsSchema = z.object({
  thumb: curl.optional(),
  index: curl.optional(),
  middle: curl.optional(),
  ring: curl.optional(),
  pinky: curl.optional(),
})

const FingerCommandSchema = z.object({
  thumb: z.number().optional(),
  index: z.number().optional(),
  middle: z.number().optional(),
  ring: z.number().optional(),
  pinky: z.number().optional(),
})

export const LimbPoseSchema = z.object({
  raise: z.number().min(0).max(180),
  heading: z.number().min(-60).max(180),
  bend: z.number().min(0).max(150),
  rotation: z.number().min(-90).max(90).optional(),
  wrist: z.number().min(-90).max(90).optional(),
  hand: LimbHandSchema.optional(),
  palm: LimbPalmSchema.optional(),
  fingers: FingerCurlsSchema.optional(),
  spread: curl.optional(),
  shrug: curl.optional(),
})

export const LimbPosesSchema = z.object({
  left_arm: LimbPoseSchema.optional(),
  right_arm: LimbPoseSchema.optional(),
  left_leg: LimbPoseSchema.optional(),
  right_leg: LimbPoseSchema.optional(),
})

export const LimbCommandSchema = z.object({
  limb: AvatarLimbSchema.describe(
    'Which limb, from your own point of view. both_arms and both_legs move the pair the same way.',
  ),
  raise: z
    .number()
    .describe(
      'Degrees the limb is lifted away from hanging straight down: 0 hangs down, 90 is level with the shoulder or hip, 180 points straight up (arms only).',
    ),
  direction: LimbDirectionSchema.optional().describe(
    'Which way the limb is lifted: front (default), diagonal (between front and side), side, across (in front of you towards the other side) or back.',
  ),
  heading: z
    .number()
    .optional()
    .describe(
      'Exact direction in degrees instead of direction, for copying a pose: 0 front, 45 diagonal, 90 straight out to the side, negative across your body (-40 in front of your chest), 180 straight back.',
    ),
  bend: z
    .number()
    .optional()
    .describe('Degrees the elbow or knee is bent: 0 is straight (default), 90 a right angle.'),
  rotation: z
    .number()
    .optional()
    .describe(
      'Degrees the upper arm or thigh is turned around its own length, + outward. With the arm out to the side and the elbow bent 90, rotation 90 points the forearm up, 0 forward, -60 down. 0 is the default.',
    ),
  hand: LimbHandSchema.optional().describe('Arms only: the shape of the hand.'),
  palm: LimbPalmSchema.optional().describe(
    'Arms only: which way the palm faces. inward means towards the middle of your body.',
  ),
  wrist: z
    .number()
    .optional()
    .describe(
      'Arms only: degrees the wrist bends, + bends the back of the hand up (like a stop sign), - bends the hand towards the palm. 0 is straight.',
    ),
  fingers: FingerCommandSchema.optional().describe(
    'Arms only: how far each finger is curled, 0 straight, 50 half bent, 100 curled into the palm. Fingers you leave out keep the hand shape. Peace sign: index 0, middle 0, ring 100, pinky 100, thumb 100.',
  ),
  spread: z
    .number()
    .optional()
    .describe('Arms only: how far the fingers are spread apart, 0 together, 100 wide apart.'),
  shrug: z
    .number()
    .optional()
    .describe(
      'Arms only: how far the shoulder is pulled up towards the ear, 0 relaxed, 100 fully.',
    ),
})

export const HeadAngleSchema = z.object({
  turn: z.number().optional(),
  tilt: z.number().optional(),
  bow: z.number().optional(),
})

export const TorsoSchema = z.object({
  lean: z.number().optional(),
  side: z.number().optional(),
  twist: z.number().optional(),
})

const HeadAngleCommandSchema = z.object({
  turn: z
    .number()
    .optional()
    .describe('Degrees you turn your head, + to your left, - to your right.'),
  tilt: z
    .number()
    .optional()
    .describe('Degrees you tilt your head sideways, + left ear towards your left shoulder.'),
  bow: z.number().optional().describe('Degrees you bow your head, + chin down, - chin up.'),
})

const TorsoCommandSchema = z.object({
  lean: z.number().optional().describe('Degrees your upper body leans, + forward, - back.'),
  side: z.number().optional().describe('Degrees your upper body bends sideways, + to your left.'),
  twist: z
    .number()
    .optional()
    .describe('Degrees your shoulders turn, + to your left, - to your right.'),
})

export const AvatarModelSchema = z.string().regex(/^[\w-]+(\.[\w-]+)*\.glb$/)

export const AvatarSchema = z.object({
  model: AvatarModelSchema,
  rig: AvatarRigSchema,
  mood: AvatarMoodSchema,
})

export const AvatarUploadSchema = AvatarSchema.pick({ model: true, rig: true })

export const BodyCommandSchema = z.object({
  mood: AvatarMoodSchema.optional().describe(
    'Your overall emotional state, shown in your face and posture until you change it.',
  ),
  face: AvatarFaceSchema.optional().describe(
    'A facial expression. "relaxed" ends a held expression. laugh, wink and eye_roll are always brief.',
  ),
  eyes: AvatarEyesSchema.optional().describe(
    'Open or close your eyes. Closed eyes stay closed until you open them again.',
  ),
  gaze: AvatarGazeSchema.optional().describe(
    'Where you look, from your own point of view. "student" looks back at the student.',
  ),
  head: AvatarHeadMoveSchema.optional().describe('A brief nod (yes) or head shake (no).'),
  hands: AvatarHandsSchema.optional().describe(
    'What your hands do. "show" holds up both hands with the palms towards the student. "rest" lowers them. wave is always brief.',
  ),
  head_angle: HeadAngleCommandSchema.optional().describe(
    'Exact head angle in degrees, for copying a head tilt or turn. It replaces the head part of gaze, your eyes still follow gaze. All 0 straightens your head.',
  ),
  torso: TorsoCommandSchema.optional().describe(
    'Exact upper body angle in degrees, for copying leaning or turning. All 0 straightens up.',
  ),
  limbs: z
    .array(LimbCommandSchema)
    .max(6)
    .optional()
    .describe(
      'Exact positions of your arms and legs in degrees, for requests like "lift both arms", "hold your arms straight out in front of you" or "lift your right leg and bend the knee". One entry per limb, or both_arms / both_legs. raise 0 with bend 0 lowers a limb back to rest. Posing an arm replaces the hands gesture on it.',
    ),
  hold: z
    .boolean()
    .optional()
    .describe(
      'true keeps the face, gaze, hands and limbs until you change them, for requests like "keep smiling", "hold your hands up" or "keep your arms there until I say". false or missing keeps them for the given seconds and then you relax on your own.',
    ),
  seconds: z
    .number()
    .optional()
    .describe(
      'Only without hold: how many seconds you keep the position once you are in it, before you relax on your own, from 1 to 120. Default 4. Use the time the student asks for, for example 10 for "hold it for ten seconds". Moving there and back takes extra time on top.',
    ),
  pace: BodyPaceSchema.optional().describe(
    'How fast you move: slow for careful, stiff, painful or tired movements, quick for a startle or a reflex, normal (default) otherwise. Relaxing afterwards uses the same pace.',
  ),
})

export const BodyToolSchema = BodyCommandSchema.extend({
  reason: z
    .string()
    .describe(
      'A few words on why the patient does this, for the teaching staff. For example "the student asked me to smile" or "sudden stab of pain".',
    ),
})

export const AvatarBodySchema = z.object({
  mood: AvatarMoodSchema,
  face: AvatarFaceSchema,
  eyes: AvatarEyesSchema,
  gaze: AvatarGazeSchema,
  hands: AvatarHandsSchema,
  limbs: LimbPosesSchema,
  head_angle: HeadAngleSchema.nullable(),
  torso: TorsoSchema.nullable(),
  pace: BodyPaceSchema,
})

export const BodyMomentSchema = z.object({
  face: AvatarFaceSchema.optional(),
  head: AvatarHeadMoveSchema.optional(),
  seconds: z.number().positive().max(120),
})

export const BodyMoveSchema = z.object({
  body: AvatarBodySchema,
  moment: BodyMomentSchema.nullable(),
  notes: z.array(z.string()).optional(),
})

export type AvatarMood = z.infer<typeof AvatarMoodSchema>
export type AvatarRig = z.infer<typeof AvatarRigSchema>
export type AvatarFace = z.infer<typeof AvatarFaceSchema>
export type AvatarEyes = z.infer<typeof AvatarEyesSchema>
export type AvatarGaze = z.infer<typeof AvatarGazeSchema>
export type AvatarHeadMove = z.infer<typeof AvatarHeadMoveSchema>
export type AvatarHands = z.infer<typeof AvatarHandsSchema>
export type AvatarFrame = z.infer<typeof AvatarFrameSchema>
export type AvatarLimb = z.infer<typeof AvatarLimbSchema>
export type LimbSide = z.infer<typeof LimbSideSchema>
export type LimbDirection = z.infer<typeof LimbDirectionSchema>
export type LimbHand = z.infer<typeof LimbHandSchema>
export type LimbPalm = z.infer<typeof LimbPalmSchema>
export type BodyPace = z.infer<typeof BodyPaceSchema>
export type FingerName = z.infer<typeof FingerNameSchema>
export type FingerCurls = z.infer<typeof FingerCurlsSchema>
export type HeadAngle = z.infer<typeof HeadAngleSchema>
export type Torso = z.infer<typeof TorsoSchema>
export type LimbPose = z.infer<typeof LimbPoseSchema>
export type LimbPoses = z.infer<typeof LimbPosesSchema>
export type LimbCommand = z.infer<typeof LimbCommandSchema>
export type Avatar = z.infer<typeof AvatarSchema>
export type AvatarUpload = z.infer<typeof AvatarUploadSchema>
export type BodyCommand = z.infer<typeof BodyCommandSchema>
export type BodyToolCall = z.infer<typeof BodyToolSchema>
export type AvatarBody = z.infer<typeof AvatarBodySchema>
export type BodyMoment = z.infer<typeof BodyMomentSchema>
export type BodyMove = z.infer<typeof BodyMoveSchema>
