import type { Rect, Size } from '../domain/gameCase'

export interface CaseImage {
  src: string
  crop: Rect
}

export interface Requirement {
  label: string
  value: string
}

export const CASE_FEATURES = [
  'Talk to your patient by voice. They answer out loud, and cough, sigh and laugh.',
  '3D patients who react while you take the history.',
  'Measure blood pressure, oxygen and temperature.',
  'Prescribe from a real medication list.',
  'Write your diagnosis on the clipboard and get it scored.',
  'Debrief with the transcript and the vitals.',
  'Create your own patients in the persona editor.',
]

export const CASE_CREDITS = ['Sebastian Stepper', 'Manuel Kienlein', 'map-per']

export const CASE_TAGLINE = 'The patient is waiting.'

export const CASE_BLURB =
  'Ask your questions out loud and your patient answers in their own voice. Take the history, measure the vitals, prescribe, and write down your diagnosis. Then see how you did.'

export const CASE_HIGHLIGHTS = [
  'Real conversations by voice',
  'Lifelike 3D patients',
  'Scored diagnosis and debrief',
]

export const CASE_FINE_PRINT = 'Microphone required.'

export const CASE_REQUIREMENTS: Requirement[] = [
  { label: 'OS', value: 'macOS, Linux or Windows' },
  { label: 'Processor', value: 'Apple M1 or newer recommended' },
  { label: 'Memory', value: '16 GB RAM' },
  { label: 'Graphics', value: 'Browser with WebGL 2' },
  { label: 'Storage', value: '1.2 GB for the speech models' },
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

export const CASE_BLURB_TEXT: Rect = { x: 50, y: 170, width: 420, height: 420 }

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
