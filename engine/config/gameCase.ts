import type { Rect, Size } from '../domain/gameCase'

export interface CaseImage {
  src: string
  crop: Rect
}

export interface Requirement {
  label: string
  value: string
}

export interface Control {
  key: string
  action: string
}

export const CASE_TITLE = 'Avelios Patient Simulator 26'

export const CASE_SUBTITLE = 'A voice-first training app for medical students.'

export const CASE_STEPS = [
  'Choose one of many clinical patient scenarios.',
  'Ask your questions out loud, or type them.',
  'Take the pulse, blood pressure, oxygen saturation or temperature.',
  'Write down your diagnosis, differentials and medical treatment.',
  'Read the debrief and your score.',
]

export const CASE_FEATURES = [
    'Interact with the patient through your webcam.',
    'The 3D patient lip-syncs as they speak and makes movements when you ask.',
  'They can cough, sigh and laugh and feel pain.',
    'Create own patient personas or let AI generate one by a single line.',
  'Some facts come up on their own, others only when you ask.',
    'Patient personas close to real clinical scenarios.',
    'Advanced AI grading and feedback for your diagnosis.',
    'Runs on your local laptop, without needing heavy GPU servers',
    'Uses local LLMs or outsource it to cloud LLMs like Anthropic or OpenAI',
    'Import own avatars or use your own voice',
]

export const CASE_CONTROLS: Control[] = [
  { key: 'M', action: 'Mute or unmute the microphone' },
  { key: 'C', action: 'Turn the camera on or off' },
  { key: 'K', action: 'Open or close the instrument kit' },
  { key: 'E', action: 'End the interview' },
  { key: 'D', action: 'Debug panel' },
]

export const CASE_CREDITS = [
  'Sebastian Stepper, Manuel Kienlein, Felix Hahn',
  'Avatar: TalkingHead by met4citizen',
  'Medication photos: Wikimedia Commons',
  'MIT licence, 2026',
]

export const CASE_HEADLINE = ['Talk. Examine.', 'Diagnose.']

export const CASE_STICKER = { value: '8', label: 'patients' }

export const CASE_BLURB =
  'Speak in your own words and your patient answers out loud, in their own voice. Take the history, examine them, commit to a diagnosis and get scored.'

export const CASE_HIGHLIGHTS = [
  'Real conversations by voice and webcam',
  '3D patients with lip-sync, mimics, movement gestures, personalities',
  'A patient who copies your pose, makes a caught and feels pain',
  'Four instruments to examine with',
  'A intelligent AI scored debrief with feedback for doctor',
  'Create your own custom patients and training scenarios',
]

export const CASE_SHOTS = {
  src: '/case-shots.webp',
  size: { width: 520, height: 325 },
  captions: ['Interview', 'Diagnose', 'Debrief'],
  tilts: [-3, 2, -2],
} as const

export const CASE_FINE_PRINT =
  'Requires a microphone, Node.js 24, a LiveKit Cloud project and an Anthropic API key. The speech models run on your machine. MIT licence.'

export const CASE_REQUIREMENTS: Requirement[] = [
  { label: 'OS', value: 'macOS, or Linux and Windows with Docker' },
  { label: 'Processor', value: 'Apple Silicon recommended' },
  { label: 'Memory', value: '16 GB RAM' },
  { label: 'Graphics', value: 'Any browser with WebGL 2' },
  { label: 'Storage', value: 'About 1.2 GB for the speech models' },
]

export const CASE_SIZE = { width: 1.4, height: 1.9, depth: 0.14, wall: 0.012 } as const

export const CASE_TEXTURE: Size = { width: 1024, height: 1390 }

export const CASE_FRONT: CaseImage = {
  src: '/intro-cover.webp',
  crop: { x: 34, y: 36, width: 759, height: 1030 },
}

export const CASE_BACK: CaseImage = {
  src: '/case-back.webp',
  crop: { x: 28, y: 25, width: 820, height: 1113 },
}

export const CASE_EDGES = {
  src: '/case-edges.webp',
  spine: { x: 0, y: 0, width: 1452, height: 130 },
  side: { x: 0, y: 130, width: 1452, height: 130 },
  top: { x: 0, y: 260, width: 1412, height: 66 },
  bottom: { x: 0, y: 326, width: 1412, height: 76 },
} as const

export const CASE_INSIDE_LEFT: CaseImage = {
  src: '/intro-case.webp',
  crop: { x: 9, y: 170, width: 597, height: 879 },
}

export const CASE_INSIDE_RIGHT: CaseImage = {
  src: '/intro-case.webp',
  crop: { x: 648, y: 170, width: 597, height: 879 },
}

export const CASE_DISC = { src: '/intro-disc.webp', center: { x: 938, y: 602 }, diameter: 514 }

export const CASE_PAPER: Rect = { x: 132, y: 206, width: 452, height: 808 }

export const CASE_PAPER_TEXT: Rect = { x: 150, y: 238, width: 415, height: 755 }

export const CASE_HEADLINE_TEXT: Rect = { x: 50, y: 44, width: 580, height: 130 }

export const CASE_STICKER_AT = { x: 742, y: 112, radius: 72 }

export const CASE_BLURB_TEXT: Rect = { x: 50, y: 196, width: 430, height: 380 }

export const CASE_SHOTS_BOX: Rect = { x: 46, y: 640, width: 784, height: 216 }

export const CASE_FINE_PRINT_TEXT: Rect = { x: 54, y: 872, width: 780, height: 40 }

export const CASE_REQUIREMENTS_BOX: Rect = { x: 54, y: 925, width: 442, height: 186 }

export const CASE_REQUIREMENT_VALUES = { x: 168, right: 482, rows: [976, 1006, 1034, 1062, 1090] }

export const CASE_VIEW = {
  fov: 30,
  margin: 1.3,
  startAzimuth: Math.PI + 0.5,
  startPolar: Math.PI / 2 - 0.14,
  openPolar: Math.PI / 2 - 0.08,
  minPolar: Math.PI * 0.22,
  maxPolar: Math.PI * 0.78,
  zoomRange: [0.55, 1.5],
  hingeMs: 1100,
  cameraMs: 1100,
  discTurnSeconds: 12,
  clickSlop: 6,
  doubleClickMs: 280,
  focusMargin: 1.1,
  focusZoom: 0.5,
} as const
