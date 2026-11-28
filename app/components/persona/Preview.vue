<template>
  <div class="preview">
    <div ref="host" class="preview-scene" :class="{ ready: status === 'ready' }" />
    <p
      v-if="status !== 'ready'"
      class="preview-note"
      :role="status === 'failed' ? 'alert' : undefined"
    >
      <template v-if="status === 'failed'">The model could not be shown.</template>
      <span v-else class="preview-progress">
        <span :style="{ transform: `scaleX(${progress})` }" />
      </span>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { Avatar } from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'

const props = defineProps<{ avatar: Avatar; sex: CaseSummary['sex'] }>()

const host = useTemplateRef<HTMLElement>('host')
const { status, progress } = useBodyPreview(host, props.avatar, props.sex)
</script>

<style scoped>
.preview {
  position: relative;
  display: grid;
  height: min(78dvh, 44rem);
  background: var(--paper-shade);
}

.preview-scene,
.preview-note {
  grid-area: 1 / 1;
  min-width: 0;
  min-height: 0;
}

.preview-scene {
  opacity: 0;
  cursor: grab;
  transition: opacity 0.6s var(--ease-glide);
}

.preview-scene:active {
  cursor: grabbing;
}

.preview-scene.ready {
  opacity: 1;
}

.preview-scene :deep(canvas) {
  display: block;
}

.preview-note {
  display: grid;
  place-items: center;
  color: var(--paper-print);
  font-size: 0.875rem;
}

.preview-progress {
  width: 4.5rem;
  height: 2px;
  overflow: hidden;
  border-radius: 9999px;
  background: var(--paper-rule);
}

.preview-progress span {
  display: block;
  height: 100%;
  background: var(--paper-ink);
  transform-origin: left;
  transition: transform 0.3s var(--ease-glide);
}

@media (prefers-reduced-motion: reduce) {
  .preview-scene,
  .preview-progress span {
    transition: none;
  }
}
</style>
