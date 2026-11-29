<template>
  <div class="mx-auto max-w-5xl px-5 pt-32 pb-16 sm:px-8 sm:pt-40">
    <HomeIntro ref="intro" :start-on-mount="!introFinished" @finish="introFinished = true" />

    <button
      type="button"
      class="home-disc focus-ring"
      aria-label="Replay intro"
      @pointerenter="turnDisc"
      @pointerleave="turnDisc"
      @pointermove="previewDisc"
      @click="intro?.start()"
    >
      <img ref="disc" src="/intro-disc.webp" width="850" height="850" alt="" />
    </button>

    <nav class="fixed top-5 right-5 z-30 flex items-center gap-2 sm:right-8" aria-label="Records">
      <NuxtLink to="/history" class="button-ink focus-ring h-10 px-4">
        <UIcon name="i-lucide-history" class="size-4" />
        History
      </NuxtLink>
      <NuxtLink to="/personas" class="button-ink focus-ring h-10 px-4">
        <UIcon name="i-lucide-clipboard-list" class="size-4" />
        Patient files
      </NuxtLink>
    </nav>
    <h1 class="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl">
      Choose a patient
    </h1>
    <p class="mt-5 max-w-xl text-lg leading-relaxed text-muted">
      The consultation starts by voice as soon as you pick one.
    </p>

    <div v-if="cases?.length" class="mt-10 max-w-3xl">
      <ul class="space-y-1">
        <li v-for="patient in cases" :key="patient.id">
          <CaseRow :patient="patient" />
        </li>
      </ul>
    </div>
    <div v-else class="mt-10 border-t border-hairline pt-6">
      <p class="font-medium">The patient list could not be loaded.</p>
      <p class="label mt-1">{{ error?.statusMessage ?? 'Check the dev server.' }}</p>
      <button
        type="button"
        class="focus-ring mt-4 text-sm font-medium underline underline-offset-4"
        @click="refresh()"
      >
        Try again
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { APP_NAME } from '~shared/constants'

const introFinished = useState('home-intro-finished', () => false)
const intro = useTemplateRef('intro')
const { data: cases, error, refresh } = await useFetch('/api/cases')
const disc = useTemplateRef<HTMLImageElement>('disc')
let discAnimation: Animation | undefined

function previewDisc(event: PointerEvent) {
  if (event.pointerType !== 'touch') intro.value?.previewMusic()
}

function turnDisc(event: PointerEvent) {
  const image = disc.value
  if (!image || event.pointerType === 'touch') return
  const spinning = event.type === 'pointerenter'
  if (!spinning) intro.value?.stopPreviewMusic()
  if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    discAnimation?.cancel()
    return
  }

  const style = getComputedStyle(image)
  const { a, b } = new DOMMatrixReadOnly(style.transform)
  const angle = (Math.atan2(b, a) * 180) / Math.PI
  discAnimation?.cancel()
  discAnimation = image.animate(
    { transform: [`rotate(${angle}deg)`, `rotate(${spinning ? angle + 360 : 0}deg)`] },
    spinning
      ? { duration: 9000, iterations: Infinity }
      : { duration: 450, easing: style.getPropertyValue('--ease-glide').trim() },
  )
}

onBeforeUnmount(() => discAnimation?.cancel())

useHead({ title: APP_NAME })
</script>

<style scoped>
.home-disc {
  --disc-offset-x: -55%;
  position: fixed;
  top: 1rem;
  left: 0;
  width: 6.5rem;
  border-radius: 50%;
  transform: translateX(var(--disc-offset-x));
  cursor: pointer;
  transition: transform 0.45s var(--ease-glide);
}

.home-disc img {
  width: 100%;
  height: auto;
  filter: drop-shadow(0 0.75rem 1.5rem rgb(15 23 42 / 0.16));
  user-select: none;
}

@media (min-width: 40rem) {
  .home-disc {
    width: 8rem;
  }
}

@media (min-width: 75rem) {
  .home-disc {
    top: 50%;
    width: min(34rem, 70svh, calc((100vw - 64rem) / 1.2));
    translate: 0 -50%;
  }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .home-disc:hover {
    --disc-offset-x: -40%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-disc {
    transition: none;
  }
}
</style>
