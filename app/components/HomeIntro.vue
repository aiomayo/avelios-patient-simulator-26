<template>
  <dialog
    ref="dialog"
    class="home-intro"
    :class="{ playing }"
    aria-label="Avelios Patient Simulator 26 intro"
    @animationend.self="skip"
    @close="emit('finish')"
  >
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
  </dialog>
</template>

<script setup lang="ts">
const emit = defineEmits<{ finish: [] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const cover = useTemplateRef<HTMLImageElement>('cover')
const disc = useTemplateRef<HTMLImageElement>('disc')
const playing = ref(false)
let imageTimeout: ReturnType<typeof setTimeout> | undefined

function skip() {
  dialog.value?.close()
}

onMounted(async () => {
  const modal = dialog.value
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !modal) {
    emit('finish')
    return
  }

  modal.showModal()
  imageTimeout = setTimeout(skip, 1500)
  try {
    await Promise.all([cover.value?.decode(), disc.value?.decode()])
    if (modal.open) playing.value = true
  } catch {
    skip()
  } finally {
    clearTimeout(imageTimeout)
  }
})

onBeforeUnmount(() => clearTimeout(imageTimeout))
</script>

<style scoped>
:global(html:has(.home-intro[open])) {
  overflow: hidden;
}

.home-intro {
  --intro-duration: 3.3s;
  --cover-height: min(64svh, 59vw, 34rem);
  --cover-offset: -31.5%;
  --disc-offset: 36.3%;
  --disc-stop-angle: 390deg;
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

.playing {
  animation: reveal-home var(--intro-duration) ease both;
}

.playing .intro-cover {
  animation: slide-cover var(--intro-duration) var(--ease-glide) both;
}

.playing .intro-disc {
  animation: slide-disc var(--intro-duration) var(--ease-glide) both;
}

@keyframes slide-cover {
  0%,
  17% {
    transform: translateX(0);
  }
  54%,
  77% {
    transform: translateX(var(--cover-offset));
  }
  100% {
    transform: translate(var(--cover-offset), var(--exit-drop));
  }
}

@keyframes slide-disc {
  0%,
  17% {
    transform: translateX(0) rotate(0deg);
    opacity: 0;
  }
  24% {
    opacity: 1;
  }
  54%,
  77% {
    transform: translateX(var(--disc-offset)) rotate(var(--disc-stop-angle));
  }
  100% {
    transform: translate(var(--disc-offset), var(--exit-drop)) rotate(var(--disc-stop-angle));
    opacity: 1;
  }
}

@keyframes reveal-home {
  0%,
  80% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>
