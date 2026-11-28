<template>
  <canvas ref="canvas" class="trace block h-28 w-full" aria-hidden="true" />
</template>

<script setup lang="ts">
const props = defineProps<{ patientLevel: () => number; studentLevel: () => number }>()

const SAMPLES = 220
const SAMPLES_PER_SECOND = 70

interface Lane {
  level: () => number
  token: string
  color: string
  baseline: number
  envelope: number
  phase: number
  samples: number[]
}

const canvas = ref<HTMLCanvasElement | null>(null)

const lanes: Lane[] = [
  { level: props.patientLevel, token: '--patient', baseline: 0.32 },
  { level: props.studentLevel, token: '--student', baseline: 0.72 },
].map((lane) => ({
  ...lane,
  color: '#888',
  envelope: 0,
  phase: 0,
  samples: Array.from({ length: SAMPLES }, () => 0),
}))

let context: CanvasRenderingContext2D | null = null
let observer: ResizeObserver | null = null
let frame = 0
let last = 0
let pending = 0

function readColors() {
  const el = canvas.value
  if (!el) return
  const style = getComputedStyle(el)
  for (const lane of lanes) lane.color = style.getPropertyValue(lane.token).trim() || lane.color
}

function resize() {
  const el = canvas.value
  if (!el) return
  const ratio = window.devicePixelRatio || 1
  el.width = Math.round(el.clientWidth * ratio)
  el.height = Math.round(el.clientHeight * ratio)
  draw()
}

function sample(lane: Lane) {
  const target = Math.min(1, Math.max(0, lane.level()))
  lane.envelope += (target - lane.envelope) * (target > lane.envelope ? 0.5 : 0.14)
  lane.phase += 0.85 + lane.envelope * 1.3
  const wave = 0.65 * Math.sin(lane.phase) + 0.35 * Math.sin(lane.phase * 2.7 + 1)
  lane.samples.push(lane.envelope * wave)
  lane.samples.shift()
}

function draw() {
  const el = canvas.value
  if (!el || !context) return
  const { width, height } = el
  const ratio = window.devicePixelRatio || 1
  const step = width / (SAMPLES - 1)
  const inset = 5 * ratio
  context.clearRect(0, 0, width, height)
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.lineWidth = 1.5 * ratio

  for (const lane of lanes) {
    const baseline = height * lane.baseline
    const amplitude = height * 0.22
    context.strokeStyle = lane.color
    context.fillStyle = lane.color
    context.beginPath()
    let y = baseline
    for (const [index, value] of lane.samples.entries()) {
      y = baseline - value * amplitude
      const x = Math.min(index * step, width - inset)
      if (index === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.stroke()
    context.beginPath()
    context.arc(width - inset, y, 2.5 * ratio, 0, Math.PI * 2)
    context.fill()
  }
}

function tick(now: number) {
  const elapsed = Math.min(0.1, (now - last) / 1000)
  last = now
  pending += elapsed * SAMPLES_PER_SECOND
  while (pending >= 1) {
    for (const lane of lanes) sample(lane)
    pending -= 1
  }
  draw()
  frame = requestAnimationFrame(tick)
}

onMounted(() => {
  const el = canvas.value
  if (!el) return
  context = el.getContext('2d')
  readColors()
  observer = new ResizeObserver(resize)
  observer.observe(el)
  resize()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  last = performance.now()
  frame = requestAnimationFrame(tick)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
})
</script>

<style scoped>
.trace {
  mask-image: linear-gradient(to right, transparent, #000 45%);
}
</style>
