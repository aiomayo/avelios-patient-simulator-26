<template>
  <Transition name="camera">
    <figure
      v-if="track"
      class="glass pointer-events-none fixed bottom-28 left-5 z-30 overflow-hidden rounded-2xl sm:left-8 lg:bottom-6"
      :class="resizing && 'select-none'"
      :style="{ width: `${width}px` }"
    >
      <video
        ref="video"
        class="mirror aspect-[4/3] w-full object-cover"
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
        @pointerdown="beginResize"
        @keydown="resizeByKey"
      />
      <figcaption class="sr-only">Your camera</figcaption>
    </figure>
  </Transition>
  <p class="sr-only" role="status">{{ announcement }}</p>
</template>

<script setup lang="ts">
import { SELF_VIEW } from '~engine/config/camera'
import { fitSelfView, resizeSelfView, selfViewLimit } from '~engine/domain/camera'

const SIZE_KEY = 'vip:camera-width'

const props = defineProps<{
  track: MediaStreamTrack | null
  snapshotAt: number | null
  patientName: string
}>()

const video = ref<HTMLVideoElement | null>(null)
const viewport = ref(1024)
const preferred = ref<number>(SELF_VIEW.defaultWidth)
const resizing = ref(false)

const limit = computed(() => selfViewLimit(viewport.value))
const width = computed(() => fitSelfView(preferred.value, viewport.value))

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

function save() {
  try {
    localStorage.setItem(SIZE_KEY, String(width.value))
  } catch {
    return
  }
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
      viewport.value,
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
  preferred.value = resizeSelfView(width.value, step, 0, viewport.value)
  save()
}

function measure() {
  viewport.value = window.innerWidth
}

onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
  try {
    const saved = Number(localStorage.getItem(SIZE_KEY))
    if (Number.isFinite(saved) && saved > 0) preferred.value = saved
  } catch {
    return
  }
})

onBeforeUnmount(() => window.removeEventListener('resize', measure))
</script>

<style scoped>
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
