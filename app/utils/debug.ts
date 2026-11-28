import type { FramePart } from '~engine/config/avatar'
import type { DebugSegmentKey } from '~engine/domain/debug'
import type { AvatarFrame } from '~engine/schemas/avatar'
import type { DebugIdleMotion, DebugMoveSource } from '~engine/schemas/debug'

export const DEBUG_SEGMENTS: Record<DebugSegmentKey, { label: string; hint: string }> = {
  turnEnd: {
    label: 'Turn end',
    hint: 'From the student going quiet to the turn being handed over',
  },
  llm: { label: 'LLM first token', hint: 'From the request to the first token of the reply' },
  tts: { label: 'TTS first audio', hint: 'From the speech request to the first audio' },
}

export const MOVE_SOURCE_LABELS: Record<DebugMoveSource, string> = {
  llm: 'AI',
  script: 'Script',
  release: 'Timer',
}

export const DEBUG_FRAMES: Record<AvatarFrame, string> = {
  bust: 'Head and shoulders',
  face: 'Close on the face',
  chest: 'Chest and hands',
  raised: 'Pulled back for raised hands',
  waist: 'Down to the waist',
  full: 'Whole body for a lifted leg',
}

export const DEBUG_FRAME_PARTS: Record<FramePart, string> = {
  head: 'head',
  shoulders: 'shoulders',
  left_hand: 'left hand',
  right_hand: 'right hand',
  left_arm: 'left arm',
  right_arm: 'right arm',
  left_leg: 'left leg',
  right_leg: 'right leg',
}

export const DEBUG_IDLE: Record<DebugIdleMotion, { label: string; hint: string }> = {
  glance: { label: 'Glances away', hint: 'While the patient is thinking about a reply' },
  nod: { label: 'Listening nods', hint: 'After the student has talked for a while' },
  eye_contact: { label: 'Eye contact', hint: 'When the student starts talking' },
  talking_hands: {
    label: 'Talking-hand cues',
    hint: 'When the patient starts a sentence; TalkingHead moves the hands only some of the time',
  },
}
