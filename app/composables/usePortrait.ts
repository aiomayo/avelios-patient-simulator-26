import type {
  BufferGeometry,
  Euler,
  Material,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Ref } from 'vue'
import { GAZE_LIMITS } from '~engine/config/avatar'
import { gazeToward } from '~engine/domain/avatar'
import type { Point } from '~engine/domain/avatar'
import type { Avatar } from '~engine/schemas/avatar'

const RENDER_PIXELS = 320
const MAX_PIXEL_RATIO = 2
const MAX_STEP_SECONDS = 0.05
const FIELD_OF_VIEW = 12
const ARM_DROP = (78 * Math.PI) / 180
const ARMS = [
  ['LeftArm', 'LeftForeArm'],
  ['RightArm', 'RightForeArm'],
] as const

export interface PortraitFraming {
  height: number
  drop: number
}

export const PORTRAIT_FRAMINGS = {
  head: { height: 6.4, drop: 0.55 },
  bust: { height: 9.5, drop: 2.1 },
} as const satisfies Record<string, PortraitFraming>
const KEY_LIGHT = { color: 0xffe9d6, intensity: 1.6, position: [0.6, 0.9, 2] } as const
const GAZE_REACH = 520
const GAZE_STIFFNESS = 9
const TURN = { Neck: 0.3, Head: 0.5 } as const
const EYE_TURN = 0.7
const BLINK_MS = 170
const BLINK_GAP_MS = [1800, 4600] as const
const IDLE_TIMEOUT_MS = 1500
const IDLE_FALLBACK_MS = 200
const LINGER_MS = 30_000

const EYE_MORPHS = [
  'eyeLookOutLeft',
  'eyeLookInLeft',
  'eyeLookOutRight',
  'eyeLookInRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeBlinkLeft',
  'eyeBlinkRight',
] as const

type EyeMorph = (typeof EYE_MORPHS)[number]

interface Joint {
  bone: Object3D
  toLocal: Quaternion
  fromLocal: Quaternion
  share: number
}

interface MorphSlot {
  influences: number[]
  index: number
}

interface Sitter {
  scene: Scene
  joints: Joint[]
  morphs: Map<EyeMorph, MorphSlot[]>
  center: Vector3
  span: number
}

interface Studio {
  renderer: WebGLRenderer
  camera: PerspectiveCamera
  loader: GLTFLoader
  environment: Texture
  sitters: Map<string, Promise<Sitter>>
  euler: Euler
  turn: Quaternion
  seat: (root: Object3D) => Sitter
  closed: boolean
  queue: Promise<unknown>
}

interface Portrait {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  model: string
  framing: PortraitFraming
  eye: Vector3 | null
  focus: Vector3 | null
  yaw: Spring
  pitch: Spring
  blinkedAt: number
  sitter: Sitter | null
  moving: boolean
  ready: Ref<boolean>
}

const portraits = new Set<Portrait>()
let studio: Studio | null = null
let opening: Promise<Studio> | null = null
let pointer: Point | null = null
let calm: MediaQueryList[] = []
let frame = 0
let running = false
let lastTick = 0
let blinkTimer = 0
let lingerTimer = 0

function isCalm(): boolean {
  return calm.some((query) => query.matches)
}

function between([low, high]: readonly [number, number]): number {
  return low + Math.random() * (high - low)
}

function idle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS })
    } else {
      window.setTimeout(resolve, IDLE_FALLBACK_MS)
    }
  })
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

function textures(material: Material): Texture[] {
  return (Object.values(material) as unknown[]).filter(
    (value): value is Texture => (value as Texture | null)?.isTexture === true,
  )
}

function prune(mesh: Mesh, pruned: Map<BufferGeometry, EyeMorph[]>) {
  const names = mesh.morphTargetDictionary
  const influences = mesh.morphTargetInfluences
  if (!names || !influences) return
  const { geometry } = mesh
  let kept = pruned.get(geometry)
  if (!kept) {
    kept = EYE_MORPHS.filter((name) => names[name] !== undefined)
    const order = kept.map((name) => names[name] as number)
    geometry.morphAttributes =
      kept.length === 0
        ? {}
        : Object.fromEntries(
            Object.entries(geometry.morphAttributes).map(([key, list]) => [
              key,
              order.flatMap((index) => list?.[index] ?? []),
            ]),
          )
    pruned.set(geometry, kept)
  }
  if (kept.length === 0) {
    mesh.morphTargetDictionary = undefined
    mesh.morphTargetInfluences = undefined
    return
  }
  mesh.morphTargetInfluences = kept.map((name) => influences[names[name] as number] ?? 0)
  mesh.morphTargetDictionary = Object.fromEntries(kept.map((name, index) => [name, index]))
}

async function open(): Promise<Studio> {
  const [three, { GLTFLoader }, { MeshoptDecoder }, { RoomEnvironment }] = await Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ])

  const renderer = new three.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(RENDER_PIXELS, RENDER_PIXELS, false)
  const lowered = new three.Quaternion()
  const parentTurn = new three.Quaternion()

  function lowerArms(root: Object3D) {
    for (const [armName, foreName] of ARMS) {
      const arm = root.getObjectByName(armName)
      const fore = root.getObjectByName(foreName)
      if (!arm?.parent || !fore) continue
      const from = fore
        .getWorldPosition(new three.Vector3())
        .sub(arm.getWorldPosition(new three.Vector3()))
        .normalize()
      const to = new three.Vector3(
        Math.sign(from.x) * Math.cos(ARM_DROP),
        -Math.sin(ARM_DROP),
        0,
      ).normalize()
      lowered.setFromUnitVectors(from, to)
      arm.parent.getWorldQuaternion(parentTurn)
      arm.quaternion.premultiply(parentTurn).premultiply(lowered).premultiply(parentTurn.invert())
      arm.updateMatrixWorld(true)
    }
  }
  renderer.outputColorSpace = three.SRGBColorSpace
  renderer.toneMapping = three.ACESFilmicToneMapping

  const room = new RoomEnvironment()
  const prefilter = new three.PMREMGenerator(renderer)
  const environment = prefilter.fromScene(room).texture
  prefilter.dispose()
  room.dispose()

  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)

  function seat(root: Object3D): Sitter {
    const scene = new three.Scene()
    scene.environment = environment
    const light = new three.DirectionalLight(KEY_LIGHT.color, KEY_LIGHT.intensity)
    light.position.set(...KEY_LIGHT.position)
    scene.add(root, light)
    scene.updateMatrixWorld(true)
    lowerArms(root)

    const left = root.getObjectByName('LeftEye')
    const right = root.getObjectByName('RightEye')
    if (!left || !right) throw new Error('Avatar has no eye bones')
    const center = left.getWorldPosition(new three.Vector3())
    const other = right.getWorldPosition(new three.Vector3())
    const span = center.distanceTo(other)
    center.add(other).multiplyScalar(0.5)

    const joints: Joint[] = []
    for (const [name, share] of Object.entries(TURN)) {
      const bone = root.getObjectByName(name)
      if (!bone?.parent) continue
      const frame = bone.parent.getWorldQuaternion(new three.Quaternion())
      joints.push({
        bone,
        toLocal: frame.clone().invert(),
        fromLocal: frame.multiply(bone.quaternion),
        share,
      })
    }

    const morphs = new Map<EyeMorph, MorphSlot[]>(EYE_MORPHS.map((name) => [name, []]))
    const pruned = new Map<BufferGeometry, EyeMorph[]>()
    root.traverse((node) => {
      node.frustumCulled = false
      if ((node as Mesh).isMesh) prune(node as Mesh, pruned)
      const { morphTargetDictionary: names, morphTargetInfluences: influences } = node as Mesh
      if (!names || !influences) return
      for (const [name, slots] of morphs) {
        const index = names[name]
        if (index !== undefined) slots.push({ influences, index })
      }
    })

    return { scene, joints, morphs, center, span }
  }

  return {
    renderer,
    camera: new three.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 50),
    loader,
    environment,
    sitters: new Map(),
    euler: new three.Euler(0, 0, 0, 'YXZ'),
    turn: new three.Quaternion(),
    seat,
    closed: false,
    queue: Promise.resolve(),
  }
}

function enqueue<T>(room: Studio, task: () => Promise<T>): Promise<T> {
  const run = room.queue.then(idle).then(() => {
    if (room.closed) throw new Error('Studio closed')
    return task()
  })
  room.queue = run.catch(() => undefined)
  return run
}

function cameraFor(sitter: Sitter, framing: PortraitFraming) {
  const focus = sitter.center.clone()
  focus.y -= framing.drop * sitter.span
  const distance = (framing.height * sitter.span) / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
  return { focus, eye: focus.clone().setZ(focus.z + distance) }
}

async function warm(room: Studio, sitter: Sitter): Promise<Sitter> {
  const { eye, focus } = cameraFor(sitter, PORTRAIT_FRAMINGS.head)
  room.camera.position.copy(eye)
  room.camera.lookAt(focus)
  await room.renderer.compileAsync(sitter.scene, room.camera)
  const pending = new Set<Texture>()
  sitter.scene.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    for (const material of [mesh.material].flat())
      for (const texture of textures(material)) pending.add(texture)
  })
  for (const texture of pending) {
    if (room.closed) break
    await nextFrame()
    room.renderer.initTexture(texture)
  }
  return sitter
}

function discard(scene: Scene) {
  scene.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    for (const material of [mesh.material].flat()) {
      for (const texture of textures(material)) {
        const image: unknown = texture.image
        if (image instanceof ImageBitmap) image.close()
        texture.dispose()
      }
      material.dispose()
    }
  })
}

function morph(sitter: Sitter, name: EyeMorph, value: number) {
  for (const slot of sitter.morphs.get(name) ?? []) slot.influences[slot.index] = value
}

function pose(room: Studio, sitter: Sitter, yaw: number, pitch: number, blink: number) {
  for (const joint of sitter.joints) {
    room.turn.setFromEuler(room.euler.set(pitch * joint.share, yaw * joint.share, 0))
    joint.bone.quaternion.copy(joint.toLocal).multiply(room.turn).multiply(joint.fromLocal)
  }
  const side = (yaw / GAZE_LIMITS.yaw) * EYE_TURN
  const drop = (pitch / GAZE_LIMITS.pitch) * EYE_TURN
  morph(sitter, 'eyeLookOutLeft', Math.max(0, side))
  morph(sitter, 'eyeLookInRight', Math.max(0, side))
  morph(sitter, 'eyeLookInLeft', Math.max(0, -side))
  morph(sitter, 'eyeLookOutRight', Math.max(0, -side))
  morph(sitter, 'eyeLookDownLeft', Math.max(0, drop))
  morph(sitter, 'eyeLookDownRight', Math.max(0, drop))
  morph(sitter, 'eyeLookUpLeft', Math.max(0, -drop))
  morph(sitter, 'eyeLookUpRight', Math.max(0, -drop))
  morph(sitter, 'eyeBlinkLeft', blink)
  morph(sitter, 'eyeBlinkRight', blink)
}

function aim(portrait: Portrait) {
  if (!pointer || isCalm()) {
    portrait.yaw.target = 0
    portrait.pitch.target = 0
    return
  }
  const rect = portrait.canvas.getBoundingClientRect()
  const eyeLine = 0.5 - portrait.framing.drop / portrait.framing.height
  const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height * eyeLine }
  const gaze = gazeToward(origin, pointer, GAZE_REACH)
  portrait.yaw.target = gaze.yaw
  portrait.pitch.target = gaze.pitch
}

function fit(room: Studio, canvas: HTMLCanvasElement) {
  const scale = Math.max(1, RENDER_PIXELS / Math.min(canvas.width, canvas.height))
  const width = Math.round(canvas.width * scale)
  const height = Math.round(canvas.height * scale)
  const target = room.renderer.domElement
  if (target.width !== width || target.height !== height)
    room.renderer.setSize(width, height, false)
  const aspect = width / height
  if (room.camera.aspect !== aspect) {
    room.camera.aspect = aspect
    room.camera.updateProjectionMatrix()
  }
}

function paint(room: Studio, portrait: Portrait, now: number, seconds: number): boolean {
  const { sitter, canvas, context, eye, focus } = portrait
  if (!sitter || !eye || !focus) return false

  aim(portrait)
  const turned = advanceSpring(portrait.yaw, seconds)
  const tilted = advanceSpring(portrait.pitch, seconds)
  const phase = (now - portrait.blinkedAt) / BLINK_MS
  const blink = phase > 0 && phase < 1 ? Math.sin(Math.PI * phase) : 0
  const moving = !turned || !tilted || blink > 0
  if (!moving && !portrait.moving && portrait.ready.value) return false
  portrait.moving = moving

  pose(room, sitter, portrait.yaw.value, portrait.pitch.value, blink)
  fit(room, canvas)
  room.camera.position.copy(eye)
  room.camera.lookAt(focus)
  room.renderer.render(sitter.scene, room.camera)
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(room.renderer.domElement, 0, 0, canvas.width, canvas.height)
  portrait.ready.value = true
  return moving
}

function tick(now: number) {
  if (!studio) return
  const seconds = Math.min(MAX_STEP_SECONDS, (now - lastTick) / 1000)
  lastTick = now
  let moving = false
  for (const portrait of portraits) moving = paint(studio, portrait, now, seconds) || moving
  running = moving
  if (moving) frame = requestAnimationFrame(tick)
}

function wake() {
  if (running || !studio) return
  running = true
  lastTick = performance.now()
  frame = requestAnimationFrame(tick)
}

function follow(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  pointer = { x: event.clientX, y: event.clientY }
  wake()
}

function release() {
  pointer = null
  wake()
}

function blink() {
  const awake = [...portraits].filter((portrait) => portrait.sitter)
  const portrait = awake[Math.floor(Math.random() * awake.length)]
  if (portrait && !isCalm() && !document.hidden) {
    portrait.blinkedAt = performance.now()
    wake()
  }
  blinkTimer = window.setTimeout(blink, between(BLINK_GAP_MS))
}

function lose() {
  for (const portrait of portraits) {
    portrait.sitter = null
    portrait.eye = null
    portrait.focus = null
    portrait.ready.value = false
  }
  halt()
}

function halt() {
  cancelAnimationFrame(frame)
  window.clearTimeout(blinkTimer)
  window.removeEventListener('pointermove', follow)
  document.documentElement.removeEventListener('pointerleave', release)
  studio?.renderer.domElement.removeEventListener('webglcontextlost', lose)
  studio = null
  running = false
  pointer = null
}

async function close(pending: Promise<Studio>) {
  if (opening === pending) {
    opening = null
    halt()
  }
  const room = await pending.catch(() => null)
  if (!room) return
  room.closed = true
  const sitters = await Promise.allSettled(room.sitters.values())
  for (const sitter of sitters) if (sitter.status === 'fulfilled') discard(sitter.value.scene)
  room.environment.dispose()
  room.renderer.dispose()
  room.renderer.forceContextLoss()
}

function sit(room: Studio, model: string): Promise<Sitter> {
  let sitter = room.sitters.get(model)
  if (!sitter) {
    sitter = enqueue(room, async () => {
      const gltf = await room.loader.loadAsync(avatarUrl(model))
      return warm(room, room.seat(gltf.scene))
    })
    room.sitters.set(model, sitter)
    sitter.catch(() => {
      if (room.sitters.get(model) === sitter) room.sitters.delete(model)
    })
  }
  return sitter
}

function linger() {
  window.clearTimeout(lingerTimer)
  lingerTimer = window.setTimeout(() => {
    if (portraits.size === 0 && opening) close(opening).catch(() => undefined)
  }, LINGER_MS)
}

function enter(): Promise<Studio> {
  window.clearTimeout(lingerTimer)
  if (!opening) {
    calm = ['(prefers-reduced-motion: reduce)', '(hover: none)'].map((query) =>
      window.matchMedia(query),
    )
    opening = idle().then(open)
    window.addEventListener('pointermove', follow, { passive: true })
    document.documentElement.addEventListener('pointerleave', release)
    const pending = opening
    pending
      .then((room) => {
        if (opening !== pending) return
        studio = room
        room.renderer.domElement.addEventListener('webglcontextlost', lose)
        blinkTimer = window.setTimeout(blink, between(BLINK_GAP_MS))
      })
      .catch(() => undefined)
  }
  return opening
}

async function hang(portrait: Portrait) {
  portraits.add(portrait)
  const room = await enter()
  const sitter = await sit(room, portrait.model)
  if (room.closed || studio !== room || !portraits.has(portrait)) return
  portrait.sitter = sitter
  Object.assign(portrait, cameraFor(sitter, portrait.framing))
  wake()
}

function unhang(portrait: Portrait) {
  portraits.delete(portrait)
  if (portraits.size === 0) linger()
}

export async function warmPortraits(models: readonly string[]) {
  if (!import.meta.client || models.length === 0) return
  const room = await enter()
  if (portraits.size === 0) linger()
  await Promise.allSettled([...new Set(models)].map((model) => sit(room, model)))
}

export function usePortrait(
  canvas: Ref<HTMLCanvasElement | null>,
  avatar: () => Avatar | undefined,
  framing: PortraitFraming = PORTRAIT_FRAMINGS.head,
) {
  const ready = ref(false)
  let portrait: Portrait | null = null

  onMounted(() => {
    const el = canvas.value
    const model = avatar()?.model
    const context = el?.getContext('2d')
    if (!el || !model || !context) return

    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio)
    el.width = Math.round(el.clientWidth * ratio)
    el.height = Math.round(el.clientHeight * ratio)
    if (el.width === 0 || el.height === 0) return
    portrait = {
      canvas: el,
      context,
      model,
      framing,
      eye: null,
      focus: null,
      yaw: spring(0, GAZE_STIFFNESS),
      pitch: spring(0, GAZE_STIFFNESS),
      blinkedAt: Number.NEGATIVE_INFINITY,
      sitter: null,
      moving: false,
      ready,
    }
    hang(portrait).catch(() => undefined)
  })

  onBeforeUnmount(() => {
    if (portrait) unhang(portrait)
  })

  return { ready }
}
