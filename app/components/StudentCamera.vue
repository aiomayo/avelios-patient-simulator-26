<template>
  <Transition name="camera">
    <figure
      v-if="track"
      class="glass self-view fixed top-0 left-0 z-30 overflow-hidden rounded-2xl"
      :class="{
        'select-none': resizing || dragging,
        grabbing: dragging,
        glide: !resizing && !dragging,
      }"
      :style="{ width: `${width}px`, translate: `${position.x}px ${position.y}px` }"
      @pointerdown="beginDrag"
    >
      <video
        ref="video"
        class="mirror pointer-events-none aspect-[4/3] w-full object-cover"
        autoplay
        muted
        playsinline
      />
      <span v-if="snapshotAt" :key="snapshotAt" class="flash" aria-hidden="true" />
      <button
        type="button"
        class="grip focus-ring pointer-events-auto absolute top-0 right-0 size-10 rounded-tr-2xl"
        role="slider"
        aria-label="Camera size"
        :aria-valuemin="SELF_VIEW.minWidth"
        :aria-valuemax="limit"
        :aria-valuenow="width"
        @pointerdown.stop="beginResize"
        @keydown="resizeByKey"
      />
      <figcaption class="sr-only">Your camera</figcaption>
    </figure>
  </Transition>
  <p class="sr-only" role="status">{{ announcement }}</p>
</template>

<script setup lang="ts">
import { SELF_VIEW } from '~engine/config/camera'
import {
  dockSelfView,
  fitSelfView,
  moveSelfView,
  parseSelfViewDock,
  placeSelfView,
  resizeSelfView,
  selfViewLimit,
  type Viewport,
} from '~engine/domain/camera'
import type { Point } from '~engine/domain/avatar'
import type { SelfViewDock } from '~engine/schemas/camera'

const SIZE_KEY = 'vip:camera-width'
const DOCK_KEY = 'vip:camera-dock'

const props = defineProps<{
  track: MediaStreamTrack | null
  snapshotAt: number | null
  patientName: string
}>()

const video = ref<HTMLVideoElement | null>(null)
const viewport = ref<Viewport>({ width: 1024, height: 768 })
const preferred = ref<number>(SELF_VIEW.defaultWidth)
const dock = ref<SelfViewDock>(SELF_VIEW.defaultDock)
const held = ref<Point | null>(null)
const resizing = ref(false)
const dragging = computed(() => held.value !== null)

const limit = computed(() => selfViewLimit(viewport.value.width))
const width = computed(() => fitSelfView(preferred.value, viewport.value.width))
const position = computed(() =>
  held.value
    ? moveSelfView(held.value, width.value, viewport.value)
    : placeSelfView(dock.value, width.value, viewport.value),
)

const announcement = computed(() =>
  props.snapshotAt ? `${props.patientName} looked at your camera` : '',
)

watch(
  [video, () => props.track],
  ([element, track]) => {
    if (element) element.srcObject = track ? new MediaStream([track]) : null
  },
  { flush: 'post' },
)

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    return
  }
}

function save() {
  store(SIZE_KEY, String(width.value))
}

function beginDrag(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  const frame = event.currentTarget as HTMLElement
  frame.setPointerCapture(event.pointerId)
  const pointer = { x: event.clientX, y: event.clientY }
  const origin = position.value
  held.value = origin

  const move = (next: PointerEvent) => {
    held.value = {
      x: origin.x + next.clientX - pointer.x,
      y: origin.y + next.clientY - pointer.y,
    }
  }
  const end = () => {
    if (held.value) dock.value = dockSelfView(held.value, width.value, viewport.value)
    held.value = null
    frame.removeEventListener('pointermove', move)
    frame.removeEventListener('pointerup', end)
    frame.removeEventListener('pointercancel', end)
    store(DOCK_KEY, JSON.stringify(dock.value))
  }
  frame.addEventListener('pointermove', move)
  frame.addEventListener('pointerup', end)
  frame.addEventListener('pointercancel', end)
}

function beginResize(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  const start = { x: event.clientX, y: event.clientY, width: width.value }
  resizing.value = true

  const move = (next: PointerEvent) => {
    preferred.value = resizeSelfView(
      start.width,
      next.clientX - start.x,
      next.clientY - start.y,
      viewport.value.width,
    )
  }
  const end = () => {
    resizing.value = false
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', end)
    handle.removeEventListener('pointercancel', end)
    save()
  }
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', end)
  handle.addEventListener('pointercancel', end)
}

const KEY_STEPS: Record<string, number> = {
  ArrowRight: SELF_VIEW.step,
  ArrowUp: SELF_VIEW.step,
  ArrowLeft: -SELF_VIEW.step,
  ArrowDown: -SELF_VIEW.step,
}

function resizeByKey(event: KeyboardEvent) {
  const step = KEY_STEPS[event.key]
  if (step === undefined) return
  event.preventDefault()
  preferred.value = resizeSelfView(width.value, step, 0, viewport.value.width)
  save()
}

function measure() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight }
}

onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
  try {
    const saved = Number(localStorage.getItem(SIZE_KEY))
    if (Number.isFinite(saved) && saved > 0) preferred.value = saved
    dock.value = parseSelfViewDock(localStorage.getItem(DOCK_KEY))
  } catch {
    return
  }
})

onBeforeUnmount(() => window.removeEventListener('resize', measure))
</script>

<style scoped>
.self-view {
  cursor: grab;
  touch-action: none;
}

.grabbing {
  cursor: grabbing;
}

.glide {
  transition: translate 0.3s var(--ease-glide);
}

.mirror {
  transform: scaleX(-1);
}

.grip {
  cursor: nesw-resize;
  touch-action: none;
}

.flash {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 3px var(--student);
  background: rgb(255 255 255 / 0.35);
  opacity: 0;
  pointer-events: none;
  animation: flash 0.9s var(--ease-glide);
}

@keyframes flash {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

.camera-enter-active,
.camera-leave-active {
  transition:
    opacity 0.3s var(--ease-glide),
    transform 0.3s var(--ease-glide);
}

.camera-enter-from,
.camera-leave-to {
  opacity: 0;
  transform: translateY(0.5rem);
}

@media (prefers-reduced-motion: reduce) {
  .flash {
    animation-duration: 0.01s;
  }

  .camera-enter-active,
  .camera-leave-active {
    transition: none;
  }
}
</style>
