<template>
  <dialog
    ref="dialog"
    class="home-intro"
    :class="{ playing, leaving }"
    :style="{ '--intro-exit-duration': `${EXIT_DURATION}ms` }"
    aria-label="Avelios Patient Simulator 26 intro"
    @animationend.self="skip"
    @cancel.prevent="skip"
  >
    <audio ref="music" src="/intro-music.mp3" preload="auto" @playing="musicStarted" />
    <button type="button" class="intro-skip" aria-label="Skip intro" @click="skip">
      <span class="intro-art" aria-hidden="true">
        <img ref="disc" class="intro-disc" src="/intro-disc.webp" width="850" height="850" alt="" />
        <img
          ref="cover"
          class="intro-cover"
          src="/intro-cover.webp"
          width="850"
          height="1100"
          fetchpriority="high"
          alt=""
        />
      </span>
    </button>
    <button
      v-if="soundBlocked && !leaving"
      type="button"
      class="intro-sound focus-ring"
      aria-label="Play intro music"
      title="Play intro music"
      @click="playMusic"
    >
      <UIcon name="i-lucide-volume-2" class="size-5" />
    </button>
  </dialog>
</template>

<script setup lang="ts">
const props = defineProps<{ startOnMount: boolean }>()
const emit = defineEmits<{ finish: [] }>()

const EXIT_DURATION = 700
const SILENT_DURATION = 3300

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const cover = useTemplateRef<HTMLImageElement>('cover')
const disc = useTemplateRef<HTMLImageElement>('disc')
const music = useTemplateRef<HTMLAudioElement>('music')
const playing = ref(false)
const leaving = ref(false)
const soundBlocked = ref(false)
let musicPlaying = false
let previewRequested = false
let run = 0
let imageTimeout: ReturnType<typeof setTimeout> | undefined
let exitTimeout: ReturnType<typeof setTimeout> | undefined

function scheduleExit() {
  clearTimeout(exitTimeout)
  if (!playing.value || leaving.value) return
  const track = music.value
  const remaining =
    musicPlaying && track && Number.isFinite(track.duration)
      ? (track.duration - track.currentTime) * 1000
      : SILENT_DURATION
  exitTimeout = setTimeout(() => (leaving.value = true), Math.max(0, remaining - EXIT_DURATION))
}

function playMusic() {
  const started = run
  void music.value?.play().catch((error: unknown) => {
    if (started === run && error instanceof DOMException && error.name === 'NotAllowedError') {
      soundBlocked.value = true
    }
  })
}

function musicStarted() {
  if (!dialog.value?.open || music.value?.paused) return
  musicPlaying = true
  soundBlocked.value = false
  scheduleExit()
}

function stopMusic() {
  const track = music.value
  track?.pause()
  if (track && track.currentTime > 0) track.currentTime = 0
}

function previewMusic() {
  if (dialog.value?.open || previewRequested) return
  previewRequested = true
  void music.value?.play().catch(() => {})
}

function stopPreviewMusic() {
  previewRequested = false
  if (!dialog.value?.open) stopMusic()
}

function reset() {
  run += 1
  clearTimeout(imageTimeout)
  clearTimeout(exitTimeout)
  stopMusic()
  playing.value = false
  leaving.value = false
  soundBlocked.value = false
  musicPlaying = false
}

function skip() {
  reset()
  dialog.value?.close()
  emit('finish')
}

async function start() {
  const modal = dialog.value
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !modal) {
    emit('finish')
    return
  }
  if (modal.open) return

  const started = ++run
  stopMusic()
  modal.showModal()
  imageTimeout = setTimeout(skip, 1500)
  playMusic()
  try {
    await Promise.all([cover.value?.decode(), disc.value?.decode()])
    if (started !== run) return
    playing.value = true
    scheduleExit()
  } catch {
    if (started === run) skip()
  } finally {
    if (started === run) clearTimeout(imageTimeout)
  }
}

onMounted(() => {
  if (props.startOnMount) void start()
})

onBeforeUnmount(reset)
defineExpose({ start, previewMusic, stopPreviewMusic })
</script>

<style scoped>
:global(html:has(.home-intro[open])) {
  overflow: hidden;
}

.home-intro {
  --cover-height: min(64svh, 59vw, 34rem);
  --cover-offset: -31.5%;
  --disc-offset: 36.3%;
  --disc-stop-angle: 390deg;
  --roll-delay: 0.56s;
  --roll-duration: 1.22s;
  --exit-drop: 6svh;
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  background: #fff;
}

.home-intro::backdrop {
  background: transparent;
}

.intro-skip {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
  cursor: pointer;
}

.intro-art {
  display: grid;
  place-items: center;
}

.intro-cover,
.intro-disc {
  grid-area: 1 / 1;
  filter: drop-shadow(0 1rem 1.75rem rgb(15 23 42 / 0.2));
}

.intro-cover {
  z-index: 1;
  width: auto;
  height: var(--cover-height);
}

.intro-disc {
  width: calc(var(--cover-height) * 0.73);
  height: auto;
  opacity: 0;
}

.intro-skip:focus-visible {
  outline: 2px solid var(--patient);
  outline-offset: -0.5rem;
}

.intro-sound {
  position: absolute;
  right: max(1.25rem, env(safe-area-inset-right));
  bottom: max(1.25rem, env(safe-area-inset-bottom));
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  place-items: center;
  border: 1px solid var(--paper-rule);
  border-radius: 50%;
  background: var(--paper-shade);
  color: var(--paper-ink);
  cursor: pointer;
}

.intro-sound:hover {
  background: var(--paper-rule);
}

.leaving {
  animation: reveal-home var(--intro-exit-duration) ease both;
}

.leaving .intro-art {
  animation: hide-art var(--intro-exit-duration) var(--ease-glide) both;
}

.playing .intro-cover {
  animation: slide-cover var(--roll-duration) var(--ease-glide) var(--roll-delay) both;
}

.playing .intro-disc {
  animation:
    slide-disc var(--roll-duration) var(--ease-glide) var(--roll-delay) both,
    spin-disc 48s linear calc(var(--roll-delay) + var(--roll-duration)) infinite;
}

@keyframes slide-cover {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(var(--cover-offset));
  }
}

@keyframes slide-disc {
  0% {
    translate: 0;
    rotate: 0deg;
    opacity: 0;
  }
  19% {
    opacity: 1;
  }
  100% {
    translate: var(--disc-offset);
    rotate: var(--disc-stop-angle);
    opacity: 1;
  }
}

@keyframes spin-disc {
  from {
    rotate: var(--disc-stop-angle);
  }
  to {
    rotate: calc(var(--disc-stop-angle) + 360deg);
  }
}

@keyframes hide-art {
  to {
    transform: translateY(var(--exit-drop));
  }
}

@keyframes reveal-home {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
