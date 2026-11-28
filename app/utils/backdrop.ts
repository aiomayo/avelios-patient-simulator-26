export interface BackdropLook {
  colors: [string, string, string, string, string, string]
  distortion: number
  swirl: number
  speed: number
  scale: number
  rotation: number
}

export const BACKDROP_LOOKS: Record<InterviewMood, BackdropLook> = {
  idle: {
    colors: ['#a9e6e0', '#eceff3', '#cddffb', '#eceff3', '#fbdcc6', '#eceff3'],
    distortion: 0.4,
    swirl: 0,
    speed: 0.14,
    scale: 1.1,
    rotation: 0,
  },
  listening: {
    colors: ['#f6e0c4', '#f1eeea', '#f1d9c8', '#f1eeea', '#f4e6d2', '#dfe9ec'],
    distortion: 0.3,
    swirl: 0,
    speed: 0.1,
    scale: 2,
    rotation: -14,
  },
  thinking: {
    colors: ['#d3daf5', '#eaedf4', '#dfd6f2', '#eaedf4', '#d5e7ee', '#eaedf4'],
    distortion: 0.45,
    swirl: 0.08,
    speed: 0.16,
    scale: 1.7,
    rotation: 10,
  },
  speaking: {
    colors: ['#c2e6e1', '#e7f0f0', '#d3e6ef', '#e9eef0', '#c9e9e2', '#e7f0f0'],
    distortion: 0.4,
    swirl: 0.05,
    speed: 0.2,
    scale: 1.6,
    rotation: 24,
  },
}
