<template>
  <div
    class="avatar"
    :class="[size === 'lg' ? 'size-20 text-2xl' : 'size-11 text-sm', { pictured }]"
    aria-hidden="true"
  >
    <span>{{ initials }}</span>
    <canvas v-if="avatar" ref="canvas" />
  </div>
</template>

<script setup lang="ts">
import type { Avatar } from '~engine/schemas/avatar'

const props = withDefaults(defineProps<{ name: string; size?: 'md' | 'lg'; avatar?: Avatar }>(), {
  size: 'md',
})

const canvas = ref<HTMLCanvasElement | null>(null)
const { ready: pictured } = usePortrait(canvas, () => props.avatar)

const initials = computed(() =>
  props.name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase(),
)
</script>

<style scoped>
.avatar {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  border-radius: 9999px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--patient);
  background:
    radial-gradient(circle at 30% 22%, var(--glass-highlight), transparent 58%),
    color-mix(in oklab, var(--patient) 13%, var(--glass-fill-strong));
  box-shadow:
    inset 0 1px 0 0 var(--glass-highlight),
    inset 0 0 0 1px var(--glass-stroke),
    0 0 0 1px var(--glass-edge),
    0 0 0 calc(var(--level, 0) * 14px) color-mix(in oklab, var(--patient) 18%, transparent),
    0 14px 28px -16px var(--glass-shadow);
}

span,
canvas {
  transition: opacity 0.6s var(--ease-glide);
}

canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  opacity: 0;
}

.pictured span {
  opacity: 0;
}

.pictured canvas {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  span,
  canvas {
    transition: none;
  }
}
</style>
