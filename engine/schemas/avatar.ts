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

export const AVATAR_FRAMES = ['bust', 'face', 'chest', 'raised', 'waist'] as const

export const AvatarMoodSchema = z.enum(AVATAR_MOODS)

export const AvatarFrameSchema = z.enum(AVATAR_FRAMES)

export const AvatarRigSchema = z.enum(AVATAR_RIGS)

export const AvatarFaceSchema = z.enum(AVATAR_FACES)

export const AvatarEyesSchema = z.enum(AVATAR_EYES)

export const AvatarGazeSchema = z.enum(AVATAR_GAZES)

export const AvatarHeadMoveSchema = z.enum(AVATAR_HEAD_MOVES)

export const AvatarHandsSchema = z.enum(AVATAR_HANDS)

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
  hold: z
    .boolean()
    .optional()
    .describe(
      'true keeps the face, gaze and hands until you change them, for requests like "keep smiling" or "hold your hands up". false or missing does it for a few seconds and then relaxes.',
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
})

export const BodyMomentSchema = z.object({
  face: AvatarFaceSchema.optional(),
  gaze: AvatarGazeSchema.optional(),
  head: AvatarHeadMoveSchema.optional(),
  hands: AvatarHandsSchema.optional(),
  seconds: z.number().positive().max(30),
})

export const BodyMoveSchema = z.object({
  body: AvatarBodySchema,
  moment: BodyMomentSchema.nullable(),
})

export type AvatarMood = z.infer<typeof AvatarMoodSchema>
export type AvatarRig = z.infer<typeof AvatarRigSchema>
export type AvatarFace = z.infer<typeof AvatarFaceSchema>
export type AvatarEyes = z.infer<typeof AvatarEyesSchema>
export type AvatarGaze = z.infer<typeof AvatarGazeSchema>
export type AvatarHeadMove = z.infer<typeof AvatarHeadMoveSchema>
export type AvatarHands = z.infer<typeof AvatarHandsSchema>
export type AvatarFrame = z.infer<typeof AvatarFrameSchema>
export type Avatar = z.infer<typeof AvatarSchema>
export type AvatarUpload = z.infer<typeof AvatarUploadSchema>
export type BodyCommand = z.infer<typeof BodyCommandSchema>
export type BodyToolCall = z.infer<typeof BodyToolSchema>
export type AvatarBody = z.infer<typeof AvatarBodySchema>
export type BodyMoment = z.infer<typeof BodyMomentSchema>
export type BodyMove = z.infer<typeof BodyMoveSchema>
