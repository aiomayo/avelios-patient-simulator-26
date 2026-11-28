import type { ShaderMount } from '@paper-design/shaders'
import type { Ref } from 'vue'

const MAX_PIXEL_COUNT = 1280 * 720
const MAX_STEP_SECONDS = 0.05
const COLOR_STIFFNESS = [2.2, 1.9, 1.7, 1.5, 1.3, 1.1]
const SHAPE_STIFFNESS = 1.4
const SPEED_STIFFNESS = 1.2
const FLOW_BOOST = 0.3
const FLOW_REFERENCE = 0.05

type Rgba = [number, number, number, number]

export function useMeshGradient(target: Ref<HTMLElement | null>, look: () => BackdropLook) {
  const ready = ref(false)

  let mount: ShaderMount | null = null
  let parse: ((color: string) => Rgba) | null = null
  let motionQuery: MediaQueryList | null = null
  let colors: Spring[][] = []
  let distortion = spring(0, SHAPE_STIFFNESS)
  let swirl = spring(0, SHAPE_STIFFNESS)
  let scale = spring(1, SHAPE_STIFFNESS)
  let rotation = spring(0, SHAPE_STIFFNESS)
  let speed = spring(0, SPEED_STIFFNESS)
  let frame = 0
  let running = false
  let lastTick = 0
  let unmounted = false

  function all(): Spring[] {
    return [...colors.flat(), distortion, swirl, scale, rotation, speed]
  }

  function uniforms() {
    return {
      u_colors: colors.map((channels) => channels.map((channel) => channel.value)),
      u_colorsCount: colors.length,
      u_distortion: distortion.value,
      u_swirl: swirl.value,
      u_scale: scale.value,
      u_rotation: rotation.value,
    }
  }

  function aim(next: BackdropLook) {
    if (!parse) return
    next.colors.map(parse).forEach((color, i) => {
      color.forEach((channel, j) => {
        const item = colors[i]?.[j]
        if (item) item.target = channel
      })
    })
    distortion.target = next.distortion
    swirl.target = next.swirl
    scale.target = next.scale
    rotation.target = next.rotation
    speed.target = next.speed
  }

  function flow(): number {
    let fastest = 0
    for (const channel of colors.flat()) fastest = Math.max(fastest, Math.abs(channel.velocity))
    return FLOW_BOOST * Math.min(1, fastest / FLOW_REFERENCE)
  }

  function tick(now: number) {
    if (!mount) return
    const seconds = Math.min(MAX_STEP_SECONDS, (now - lastTick) / 1000)
    lastTick = now
    let settled = true
    for (const item of all()) settled = advanceSpring(item, seconds) && settled
    mount.setSpeed(speed.value + flow())
    mount.setUniforms(uniforms())
    if (settled) {
      running = false
      return
    }
    frame = requestAnimationFrame(tick)
  }

  function sync() {
    if (!mount) return
    aim(look())
    if (motionQuery?.matches) {
      cancelAnimationFrame(frame)
      running = false
      all().forEach(snapSpring)
      mount.setSpeed(0)
      mount.setUniforms(uniforms())
      return
    }
    if (running) return
    running = true
    lastTick = performance.now()
    frame = requestAnimationFrame(tick)
  }

  onMounted(async () => {
    const shaders = await import('@paper-design/shaders')
    const el = target.value
    if (unmounted || !el) return

    parse = shaders.getShaderColorFromString
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const initial = look()
    const base = parse(initial.colors[0])
    colors = initial.colors.map((_, i) =>
      base.map((channel) => spring(channel, COLOR_STIFFNESS[i] ?? SHAPE_STIFFNESS)),
    )
    distortion = spring(initial.distortion, SHAPE_STIFFNESS)
    swirl = spring(initial.swirl, SHAPE_STIFFNESS)
    scale = spring(initial.scale, SHAPE_STIFFNESS)
    rotation = spring(initial.rotation, SHAPE_STIFFNESS)
    speed = spring(initial.speed, SPEED_STIFFNESS)

    const sizing = shaders.defaultObjectSizing
    try {
      mount = new shaders.ShaderMount(
        el,
        shaders.meshGradientFragmentShader,
        {
          ...uniforms(),
          u_grainMixer: 0,
          u_grainOverlay: 0,
          u_fit: shaders.ShaderFitOptions.cover,
          u_originX: sizing.originX,
          u_originY: sizing.originY,
          u_offsetX: sizing.offsetX,
          u_offsetY: sizing.offsetY,
          u_worldWidth: sizing.worldWidth,
          u_worldHeight: sizing.worldHeight,
        },
        undefined,
        motionQuery.matches ? 0 : speed.value,
        0,
        1,
        MAX_PIXEL_COUNT,
      )
    } catch {
      return
    }

    motionQuery.addEventListener('change', sync)
    sync()
    ready.value = true
  })

  watch(look, sync)

  onBeforeUnmount(() => {
    unmounted = true
    cancelAnimationFrame(frame)
    motionQuery?.removeEventListener('change', sync)
    mount?.dispose()
    mount = null
  })

  return { ready }
}
