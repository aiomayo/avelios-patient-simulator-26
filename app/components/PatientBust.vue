<template>
  <div class="bust" :class="{ ready }" aria-hidden="true">
    <canvas ref="canvas" />
  </div>
</template>

<script setup lang="ts">
import type { Avatar } from '~engine/schemas/avatar'

const props = defineProps<{ avatar: Avatar }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const { ready } = usePortrait(canvas, () => props.avatar, PORTRAIT_FRAMINGS.bust)
</script>

<style scoped>
.bust {
  aspect-ratio: 4 / 5;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transform: translateX(-12%);
  transition:
    opacity 0.5s var(--ease-glide),
    transform 0.9s var(--ease-glide);
}

.ready canvas {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  canvas {
    transform: none;
    transition: opacity 0.3s linear;
  }
}
</style>
