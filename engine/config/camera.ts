import { BODY_TOOL_NAME } from './avatar'

export const CAMERA_TOOL_NAME = 'look_at_student'

export const CAMERA_TOOL_DESCRIPTION =
  "Look at the student through their webcam. You get up to three photos: from the start and middle of the student's last words and from right now. " +
  'Call this before you answer whenever the student shows you something, asks you to copy them ("can you do that", "like me", "do this"), asks what you see, or talks about their own posture, gesture or movement. ' +
  `To copy a pose, look first, then call ${BODY_TOOL_NAME} once with everything you saw. ` +
  'Go through it in order: for each arm the student moves, its direction (heading), how high it is (raise), the elbow (bend), where the forearm points (rotation), the palm and the wrist, then how far each finger is curled, the spread and a shrug; then their head (head_angle) and upper body (torso). ' +
  'Set wrist, fingers and spread only when the photo clearly shows a bent wrist or curled or spread fingers. A flat, straight hand is every finger 0 and spread 0, with no wrist. ' +
  'Judge front versus side from how short the arm looks: an arm pointing at the camera looks short. Use the newest photo, which is the sharpest, for the final pose. ' +
  'The photos are not mirrored: the right side of the student appears on the left of the photo. Copy with the same side of your own body that the student uses. ' +
  'If the result says the camera is off, ask the student to turn it on.'

export const CAMERA_RULE =
  `The student can turn on a webcam. You can only see them through the ${CAMERA_TOOL_NAME} tool, and you never pretend to see anything you have not looked at. ` +
  `When the student shows you a gesture or posture and asks you to do the same, call ${CAMERA_TOOL_NAME} first and then copy it with your own body. ` +
  'Speak about what you see only as the patient would, in plain words.'

export const CAMERA_DEFAULTS = {
  sampleIntervalMs: 500,
  bufferMs: 12_000,
  maxPhotos: 3,
  freshMs: 2_000,
  maxWidth: 768,
  jpegQuality: 70,
  detailWidth: 1280,
  detailQuality: 85,
  keptCalls: 2,
} as const

export const SELF_VIEW = {
  defaultWidth: 176,
  minWidth: 112,
  maxWidth: 560,
  gutter: 40,
  step: 32,
  aspect: 4 / 3,
  insets: {
    top: 80,
    side: 20,
    wideSide: 32,
    bottom: 112,
    wideBottom: 24,
  },
  wideSideFrom: 640,
  wideBottomFrom: 1024,
  defaultDock: { edge: 'bottom', along: 0 },
} as const
