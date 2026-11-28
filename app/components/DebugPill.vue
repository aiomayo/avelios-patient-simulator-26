<template>
  <UTooltip :text="debug.open ? 'Hide debug' : 'Show debug'" :kbds="['D']">
    <button
      type="button"
      class="glass focus-ring fixed top-5 right-5 z-40 flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium sm:right-8"
      :aria-expanded="debug.open"
      aria-controls="debug-panel"
      @click="debug.setOpen(!debug.open)"
    >
      <span class="numeric">{{ label }}</span>
      <UIcon name="i-lucide-bug" class="size-4 text-muted" />
    </button>
  </UTooltip>
</template>

<script setup lang="ts">
import { formatDuration } from '~engine/domain/debug'

const debug = useDebugStore()

const label = computed(() =>
  debug.summary.lastMs === null ? 'Debug' : formatDuration(debug.summary.lastMs),
)
</script>
