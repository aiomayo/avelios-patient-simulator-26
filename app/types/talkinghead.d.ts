declare module '@met4citizen/talkinghead' {
  import type { Object3D, PerspectiveCamera, Quaternion, Vector3 } from 'three'

  export type TalkingHeadPoseValue = (Quaternion | Vector3) & { t: number; d: number }

  export interface TalkingHeadPoseState<T> {
    props: Record<string, T | undefined>
  }

  export type TalkingHeadView = 'full' | 'mid' | 'upper' | 'head'

  export interface TalkingHeadCamera {
    cameraDistance?: number
    cameraX?: number
    cameraY?: number
    cameraRotateX?: number
    cameraRotateY?: number
  }

  export interface TalkingHeadLighting {
    lightAmbientColor?: number | string
    lightAmbientIntensity?: number
    lightDirectColor?: number | string
    lightDirectIntensity?: number
    lightDirectPhi?: number
    lightDirectTheta?: number
    lightSpotColor?: number | string
    lightSpotIntensity?: number
    lightSpotPhi?: number
    lightSpotTheta?: number
    lightSpotDispersion?: number
  }

  export interface TalkingHeadBehaviour {
    avatarMood?: string
    avatarMute?: boolean
    avatarIdleEyeContact?: number
    avatarIdleHeadMove?: number
    avatarSpeakingEyeContact?: number
    avatarSpeakingHeadMove?: number
    avatarIgnoreCamera?: boolean
  }

  export interface TalkingHeadOptions
    extends TalkingHeadCamera, TalkingHeadLighting, TalkingHeadBehaviour {
    ttsEndpoint?: string
    lipsyncModules?: string[]
    lipsyncLang?: string
    audioCtx?: AudioContext | null
    modelRoot?: string
    modelPixelRatio?: number
    modelFPS?: number
    modelMovementFactor?: number
    cameraView?: TalkingHeadView
    cameraRotateEnable?: boolean
    cameraPanEnable?: boolean
    cameraZoomEnable?: boolean
    update?: ((dt: number) => void) | null
  }

  export type TalkingHeadRetarget = Record<string, Record<string, number> | number>

  export interface TalkingHeadAvatar extends TalkingHeadBehaviour {
    url: string
    body?: 'M' | 'F'
    retarget?: TalkingHeadRetarget
    baseline?: Record<string, number>
    modelDynamicBones?: Record<string, unknown>[]
  }

  export interface TalkingHeadMorph {
    newvalue: number | null
    needsUpdate: boolean
  }

  export interface TalkingHeadPoseTemplate {
    standing?: boolean
    props: Record<string, { x: number | number[]; y: number | number[]; z: number | number[] }>
  }

  export class TalkingHead {
    constructor(node: HTMLElement, opt?: TalkingHeadOptions)
    opt: TalkingHeadOptions
    audioCtx: AudioContext
    mtAvatar: Record<string, TalkingHeadMorph | undefined>
    gestureTemplates: Record<string, Record<string, unknown>>
    poseTemplates: Record<string, TalkingHeadPoseTemplate | undefined>
    setPoseFromTemplate(template: TalkingHeadPoseTemplate | null, ms?: number): void
    animEmojis: Record<string, unknown>
    gesture: Record<string, unknown> | null
    animClock: number
    easing: (alpha: number) => number
    poseTarget: TalkingHeadPoseState<TalkingHeadPoseValue>
    poseBase: TalkingHeadPoseState<Quaternion | Vector3>
    poseAvatar: TalkingHeadPoseState<Quaternion | Vector3>
    updatePoseBase(t: number): void
    getPoseTemplateProp(key: string): Quaternion | Vector3
    isSpeaking: boolean
    stateName: 'idle' | 'speaking'
    showAvatar(
      avatar: TalkingHeadAvatar,
      onprogress?: ((event: ProgressEvent) => void) | null,
    ): Promise<void>
    setView(view: TalkingHeadView, opt?: TalkingHeadCamera | null): void
    cameraClock: number | null
    armature: Object3D | null
    camera: PerspectiveCamera
    controls: { target: Vector3; update(): boolean }
    setLighting(opt: TalkingHeadLighting): void
    setMood(mood: string): void
    getMood(): string
    lookAtCamera(ms: number): void
    lookAt(x: number | null, y: number | null, ms: number): void
    lookAhead(ms: number): void
    makeEyeContact(ms: number): void
    speakWithHands(delay?: number, probability?: number): void
    playGesture(name: string, seconds?: number, mirror?: boolean, ms?: number): void
    setFixedValue(key: string, value: number | null, ms?: number | null): void
    getFixedValue(key: string): number | null | undefined
    stopGesture(ms?: number): void
    start(): void
    stop(): void
    dispose(): void
  }
}

declare module '@met4citizen/headaudio/dist/headaudio.min.mjs' {
  export interface HeadAudioOptions extends AudioWorkletNodeOptions {
    visemeMinMs?: number
    visemeRampMs?: number
  }

  export class HeadAudio extends AudioWorkletNode {
    constructor(context: BaseAudioContext, options?: HeadAudioOptions)
    onvalue: ((key: string, value: number) => void) | null
    onstarted: (() => void) | null
    onended: (() => void) | null
    loadModel(url: string): Promise<void>
    update(dt: number): void
    start(): void
    stop(): void
  }
}
