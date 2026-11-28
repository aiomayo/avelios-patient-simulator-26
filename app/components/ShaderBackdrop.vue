<template>
  <div ref="surface" class="backdrop" :data-ready="ready" aria-hidden="true" />
</template>

<script setup lang="ts">
const props = defineProps<{ mood: InterviewMood }>()

const surface = ref<HTMLElement | null>(null)
const { ready } = useMeshGradient(surface, () => BACKDROP_LOOKS[props.mood])
</script>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: -1;
  background: var(--ui-bg);
}

.backdrop :deep(canvas) {
  opacity: 0;
  transition: opacity 1.2s ease;
}

.backdrop[data-ready='true'] :deep(canvas) {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .backdrop :deep(canvas) {
    transition: none;
  }
}
</style>
