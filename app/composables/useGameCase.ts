import type { Intersection, Material, Mesh, Object3D, Texture } from 'three'
import type { Ref } from 'vue'
import {
  CASE_BACK,
  CASE_DISC,
  CASE_EDGES,
  CASE_FRONT,
  CASE_INSIDE_LEFT,
  CASE_INSIDE_RIGHT,
  CASE_SHOTS,
  CASE_SIZE,
  CASE_TEXTURE,
  CASE_VIEW,
} from '~engine/config/gameCase'
import {
  caseView,
  clampCenter,
  discPlacement,
  easeInOutCubic,
  fitDistance,
  focusShot,
  focusTarget,
  lerp,
  nearestAngle,
  pickRegion,
  textureRect,
  tweenProgress,
  visibleSize,
  type CaseFace,
  type Point,
  type Rect,
  type Size,
} from '~engine/domain/gameCase'
import { backFace, coverFace, edgeFace, loadImage, paperFace, trayFace } from '~/utils/gameCaseArt'

interface Stage {
  dispose: () => void
}

interface Shot {
  azimuth: number
  polar: number
  distance: number
  targetX: number
  targetY: number
  targetZ: number
}

interface Focus {
  face: CaseFace
  region: Rect
  text: Point & Size
  surface: Point & Size
  center: Point
}

interface Tween<T> {
  from: T
  to: T
  start: number
  duration: number
}

async function build(canvas: HTMLCanvasElement, onDismiss: () => void): Promise<Stage> {
  const [
    three,
    { OrbitControls },
    { RoomEnvironment },
    front,
    back,
    inside,
    discImage,
    edges,
    shots,
  ] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/environments/RoomEnvironment.js'),
    loadImage(CASE_FRONT.src),
    loadImage(CASE_BACK.src),
    loadImage(CASE_INSIDE_LEFT.src),
    loadImage(CASE_DISC.src),
    loadImage(CASE_EDGES.src),
    loadImage(CASE_SHOTS.src),
  ])

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const { width: W, height: H, depth: D, wall } = CASE_SIZE

  const renderer = new three.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = three.SRGBColorSpace

  const scene = new three.Scene()
  const room = new RoomEnvironment()
  const prefilter = new three.PMREMGenerator(renderer)
  const environment = prefilter.fromScene(room, 0.04).texture
  prefilter.dispose()
  room.dispose()
  scene.environment = environment
  scene.environmentIntensity = 0.55
  const key = new three.DirectionalLight(0xffffff, 0.9)
  key.position.set(1.5, 2.5, 3)
  const fill = new three.DirectionalLight(0xffffff, 0.6)
  fill.position.set(-1.5, 1, -3)
  scene.add(key, fill)

  const anisotropy = renderer.capabilities.getMaxAnisotropy()
  function texture(source: HTMLCanvasElement | HTMLImageElement) {
    const map = new three.Texture(source)
    map.colorSpace = three.SRGBColorSpace
    map.anisotropy = anisotropy
    map.needsUpdate = true
    return map
  }
  const plastic = new three.MeshStandardMaterial({ color: 0x18191b, roughness: 0.45 })
  function art(source: HTMLCanvasElement) {
    return new three.MeshStandardMaterial({ map: texture(source), roughness: 0.6 })
  }

  const backArt = backFace(back, shots)
  const paperArt = paperFace(inside)
  const faces = { back: backArt, paper: paperArt }

  const box = new three.Group()
  scene.add(box)

  const backPanel = new three.Mesh(new three.BoxGeometry(W, H, wall), [
    plastic,
    plastic,
    plastic,
    plastic,
    art(trayFace(inside)),
    art(backArt.canvas),
  ])
  backPanel.position.z = -D / 2 + wall / 2
  box.add(backPanel)

  const lip = 0.001
  const rimDepth = D - lip * 2
  const top = art(edgeFace(edges, CASE_EDGES.top, false))
  const bottom = art(edgeFace(edges, CASE_EDGES.bottom, false))
  const side = art(edgeFace(edges, CASE_EDGES.side, true))
  const rims = [
    {
      size: [W + lip, wall, rimDepth],
      at: [lip / 2, H / 2 + lip - wall / 2],
      faces: [plastic, plastic, top, plastic, plastic, plastic],
    },
    {
      size: [W + lip, wall, rimDepth],
      at: [lip / 2, -H / 2 - lip + wall / 2],
      faces: [plastic, plastic, plastic, bottom, plastic, plastic],
    },
    {
      size: [wall, H + lip * 2 - wall * 2, rimDepth],
      at: [W / 2 + lip - wall / 2, 0],
      faces: [side, plastic, plastic, plastic, plastic, plastic],
    },
  ] as const
  for (const rim of rims) {
    const mesh = new three.Mesh(new three.BoxGeometry(...rim.size), [...rim.faces])
    mesh.position.set(rim.at[0], rim.at[1], 0)
    box.add(mesh)
  }

  const spine = new three.Mesh(new three.BoxGeometry(wall, H + lip * 2, D), [
    plastic,
    art(edgeFace(edges, CASE_EDGES.spine, true)),
    plastic,
    plastic,
    plastic,
    plastic,
  ])
  spine.position.x = -W / 2 - wall / 2
  box.add(spine)

  const hinge = new three.Group()
  hinge.position.set(-W / 2, 0, D / 2 - wall / 2)
  const frontPanel = new three.Mesh(new three.BoxGeometry(W, H, wall), [
    plastic,
    plastic,
    plastic,
    plastic,
    art(coverFace(front)),
    art(paperArt.canvas),
  ])
  frontPanel.position.x = W / 2
  hinge.add(frontPanel)
  box.add(hinge)

  const placement = discPlacement(CASE_DISC, CASE_INSIDE_RIGHT.crop, CASE_SIZE)
  const disc = new three.Mesh(
    new three.CircleGeometry(placement.radius, 128),
    new three.MeshStandardMaterial({
      map: texture(discImage),
      alphaTest: 0.5,
      roughness: 0.22,
      metalness: 0.15,
    }),
  )
  disc.position.set(placement.x, placement.y, -D / 2 + wall + 0.004)
  box.add(disc)

  const camera = new three.PerspectiveCamera(CASE_VIEW.fov, 1, 0.05, 50)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = !reduced
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.8
  controls.minPolarAngle = CASE_VIEW.minPolar
  controls.maxPolarAngle = CASE_VIEW.maxPolar

  const spherical = new three.Spherical()
  let open = false
  let angle = 0
  let fit = 1
  let focus: Focus | undefined
  let focusFit = 1
  let hingeTween: Tween<number> | undefined
  let cameraTween: Tween<Shot> | undefined

  function aspect() {
    return canvas.clientWidth / Math.max(1, canvas.clientHeight)
  }

  function fitFor(isOpen: boolean) {
    return fitDistance(
      caseView(isOpen, CASE_SIZE).bounds,
      aspect(),
      CASE_VIEW.fov,
      CASE_VIEW.margin,
    )
  }

  function aim(target: Focus) {
    const shot = focusShot(
      target.text,
      target.surface,
      aspect(),
      CASE_VIEW.fov,
      CASE_VIEW.focusMargin,
    )
    target.center = shot.center
    focusFit = shot.distance
  }

  function focusCamera(target: Focus, distance: number): Shot {
    const view = focusTarget(target.face, CASE_SIZE, target.center)
    return {
      azimuth: view.azimuth,
      polar: Math.PI / 2,
      distance,
      targetX: view.target.x,
      targetY: view.target.y,
      targetZ: view.target.z,
    }
  }

  function limitZoom(near: number, far: number) {
    controls.minDistance = near * CASE_VIEW.zoomRange[0]
    controls.maxDistance = far * CASE_VIEW.zoomRange[1]
  }

  function settle() {
    if (!focus) {
      limitZoom(fit, fit)
      return
    }
    controls.minDistance = focusFit * CASE_VIEW.focusZoom
    controls.maxDistance = focusFit
  }

  const offset = new three.Vector3()
  function currentShot(): Shot {
    spherical.setFromVector3(offset.copy(camera.position).sub(controls.target))
    return {
      azimuth: spherical.theta,
      polar: spherical.phi,
      distance: spherical.radius,
      targetX: controls.target.x,
      targetY: controls.target.y,
      targetZ: controls.target.z,
    }
  }

  function place(shot: Shot) {
    controls.target.set(shot.targetX, shot.targetY, shot.targetZ)
    spherical.set(shot.distance, shot.polar, shot.azimuth)
    camera.position.setFromSpherical(spherical).add(controls.target)
    camera.lookAt(controls.target)
  }

  function moveCamera(to: Shot) {
    const from = currentShot()
    limitZoom(Math.min(from.distance, to.distance), Math.max(from.distance, to.distance))
    cameraTween = {
      from,
      to: { ...to, azimuth: nearestAngle(from.azimuth, to.azimuth) },
      start: performance.now(),
      duration: reduced ? 0 : CASE_VIEW.cameraMs,
    }
  }

  function setOpen(next: boolean) {
    open = next
    hingeTween = {
      from: angle,
      to: next ? Math.PI : 0,
      start: performance.now(),
      duration: reduced ? 0 : CASE_VIEW.hingeMs,
    }
    fit = fitFor(next)
    moveCamera(home())
  }

  function home(): Shot {
    return {
      azimuth: open ? 0 : currentShot().azimuth,
      polar: open ? CASE_VIEW.openPolar : CASE_VIEW.startPolar,
      distance: fit,
      targetX: caseView(open, CASE_SIZE).target.x,
      targetY: 0,
      targetZ: 0,
    }
  }

  function setFocus(target: Focus | undefined) {
    focus = target
    controls.enableRotate = !target
    if (!target) {
      moveCamera(home())
      return
    }
    aim(target)
    moveCamera(focusCamera(target, focusFit))
  }

  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const next = fitFor(open)
    if (focus) {
      aim(focus)
      if (!cameraTween) place(focusCamera(focus, focusFit))
    } else if (!cameraTween) {
      const shot = currentShot()
      place({ ...shot, distance: (shot.distance * next) / fit })
    }
    fit = next
    if (!cameraTween) settle()
  }

  const raycaster = new three.Raycaster()
  const pointer = new three.Vector2()
  let pressed: { x: number; y: number } | undefined
  let trail: { x: number; y: number } | undefined
  let waiting: { target: Focus; timer: number } | undefined

  function hitAt(event: PointerEvent): Intersection | undefined {
    const bounds = canvas.getBoundingClientRect()
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    )
    raycaster.setFromCamera(pointer, camera)
    return raycaster.intersectObject(box, true)[0]
  }

  function faceOf(hit: Intersection | undefined): CaseFace | undefined {
    if (hit?.face?.materialIndex !== 5) return undefined
    if (hit.object === backPanel) return 'back'
    if (hit.object === frontPanel && open && !hingeTween) return 'paper'
    return undefined
  }

  function focusAt(hit: Intersection | undefined): Focus | undefined {
    const face = faceOf(hit)
    if (!face || !hit?.uv) return undefined
    const point = { x: hit.uv.x * CASE_TEXTURE.width, y: (1 - hit.uv.y) * CASE_TEXTURE.height }
    const art = faces[face]
    const region = pickRegion(point, art.regions)
    if (!region) return undefined
    const text = textureRect(region, CASE_TEXTURE, CASE_SIZE)
    const surface = textureRect(art.surface, CASE_TEXTURE, CASE_SIZE)
    return { face, region, text, surface, center: text }
  }

  function click(hit: boolean) {
    if (focus) setFocus(undefined)
    else if (hit) setOpen(!open)
    else onDismiss()
  }

  function onDown(event: PointerEvent) {
    pressed = { x: event.clientX, y: event.clientY }
    trail = pressed
  }

  function onUp(event: PointerEvent) {
    if (!pressed) return
    const moved = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y)
    pressed = undefined
    if (moved > CASE_VIEW.clickSlop) return
    const hit = hitAt(event)
    const target = focusAt(hit)
    if (waiting) {
      window.clearTimeout(waiting.timer)
      const first = waiting.target
      waiting = undefined
      if (target && first.face === target.face) {
        setFocus(focus?.region === target.region ? undefined : target)
        return
      }
      click(true)
    }
    if (!target) {
      click(Boolean(hit))
      return
    }
    waiting = {
      target,
      timer: window.setTimeout(() => {
        waiting = undefined
        click(true)
      }, CASE_VIEW.doubleClickMs),
    }
  }

  function scroll(event: PointerEvent, target: Focus) {
    if (!trail) return
    const dx = event.clientX - trail.x
    const dy = event.clientY - trail.y
    trail = { x: event.clientX, y: event.clientY }
    const { distance } = currentShot()
    const visible = visibleSize(distance, aspect(), CASE_VIEW.fov)
    const unit = visible.height / Math.max(1, canvas.clientHeight)
    target.center = clampCenter(
      { x: target.center.x - dx * unit, y: target.center.y + dy * unit },
      visible,
      target.surface,
    )
    place(focusCamera(target, distance))
  }

  function onHover(event: PointerEvent) {
    if (pressed && focus && !cameraTween) {
      scroll(event, focus)
      return
    }
    if (event.buttons || event.pointerType === 'touch') return
    canvas.style.cursor = hitAt(event) ? 'pointer' : 'default'
  }

  function onDrag() {
    cameraTween = undefined
    settle()
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointermove', onHover)
  controls.addEventListener('start', onDrag)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  camera.aspect = aspect()
  camera.updateProjectionMatrix()
  fit = fitFor(false)
  settle()
  place({
    azimuth: CASE_VIEW.startAzimuth,
    polar: CASE_VIEW.startPolar,
    distance: fit,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
  })
  resize()

  const turnRate = (Math.PI * 2) / CASE_VIEW.discTurnSeconds
  let last = performance.now()
  renderer.setAnimationLoop((now: number) => {
    const delta = Math.min(0.1, (now - last) / 1000)
    last = now

    if (hingeTween) {
      const progress = tweenProgress(now - hingeTween.start, hingeTween.duration)
      angle = lerp(hingeTween.from, hingeTween.to, easeInOutCubic(progress))
      hinge.rotation.y = -angle
      if (progress >= 1) hingeTween = undefined
    }

    if (cameraTween) {
      const { from, to } = cameraTween
      const progress = tweenProgress(now - cameraTween.start, cameraTween.duration)
      const t = easeInOutCubic(progress)
      place({
        azimuth: lerp(from.azimuth, to.azimuth, t),
        polar: lerp(from.polar, to.polar, t),
        distance: lerp(from.distance, to.distance, t),
        targetX: lerp(from.targetX, to.targetX, t),
        targetY: lerp(from.targetY, to.targetY, t),
        targetZ: lerp(from.targetZ, to.targetZ, t),
      })
      if (progress >= 1) {
        cameraTween = undefined
        settle()
      }
    } else {
      controls.update()
    }

    if (!reduced) disc.rotation.z -= delta * turnRate
    renderer.render(scene, camera)
  })

  function dispose() {
    renderer.setAnimationLoop(null)
    if (waiting) window.clearTimeout(waiting.timer)
    observer.disconnect()
    canvas.removeEventListener('pointerdown', onDown)
    canvas.removeEventListener('pointerup', onUp)
    canvas.removeEventListener('pointermove', onHover)
    controls.removeEventListener('start', onDrag)
    controls.dispose()
    const materials = new Set<Material>()
    box.traverse((node: Object3D) => {
      const mesh = node as Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      for (const material of [mesh.material].flat()) materials.add(material)
    })
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if ((value as Texture | null)?.isTexture) (value as Texture).dispose()
      }
      material.dispose()
    }
    environment.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }

  return { dispose }
}

export function useGameCase(canvas: Ref<HTMLCanvasElement | null>, onDismiss: () => void) {
  let stage: Stage | undefined
  let run = 0

  async function start() {
    const element = canvas.value
    if (!element) return false
    if (stage) return true
    const started = ++run
    let built: Stage
    try {
      built = await build(element, onDismiss)
    } catch {
      return started !== run
    }
    if (started !== run) {
      built.dispose()
      return true
    }
    stage = built
    return true
  }

  function stop() {
    run += 1
    stage?.dispose()
    stage = undefined
  }

  onBeforeUnmount(stop)

  return { start, stop }
}
