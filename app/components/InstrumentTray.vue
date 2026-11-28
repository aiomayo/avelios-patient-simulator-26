<template>
  <div
    ref="tray"
    class="glass pointer-events-auto flex max-w-[calc(100vw-2.5rem)] flex-wrap items-center justify-center gap-1 rounded-[2rem] p-2"
    role="group"
    aria-label="Instruments"
    @keydown.esc.stop="emit('close')"
  >
    <UTooltip text="Back" :kbds="['K']">
      <button
        type="button"
        class="tile focus-ring grid size-12 place-items-center rounded-full text-muted"
        aria-label="Back"
        @click="emit('close')"
      >
        <UIcon name="i-lucide-chevron-left" class="size-5" />
      </button>
    </UTooltip>

    <UTooltip v-for="tile in tiles" :key="tile.id" :text="tile.name">
      <button
        type="button"
        class="tile focus-ring flex h-12 items-center gap-2 rounded-full px-3 text-sm font-medium sm:pr-4"
        :aria-label="tile.title"
        :aria-disabled="tile.locked"
        :aria-busy="tile.busy"
        :data-done="Boolean(tile.reading)"
        :style="{ '--measure-ms': `${tile.measureMs}ms` }"
        @click="pick(tile)"
      >
        <span
          class="relative grid size-7 place-items-center"
          :class="tile.reading ? 'max-sm:hidden' : ''"
        >
          <UIcon :name="tile.icon" class="size-4.5" :class="tile.reading ? 'text-patient' : ''" />
          <svg
            v-if="tile.busy"
            class="progress absolute inset-0 size-full -rotate-90"
            viewBox="0 0 28 28"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="13" pathLength="100" />
          </svg>
        </span>
        <span v-if="tile.reading" class="numeric font-semibold tracking-tight whitespace-nowrap">
          {{ tile.reading.value }}
          <span class="text-xs font-normal text-muted max-sm:hidden">{{ tile.reading.unit }}</span>
        </span>
        <span v-else class="max-sm:hidden">{{ tile.measures }}</span>
      </button>
    </UTooltip>
  </div>
</template>

<script setup lang="ts">
import { INSTRUMENTS } from '~engine/config/instruments'
import type { InstrumentId, Reading } from '~engine/schemas/instrument'

const props = defineProps<{
  readings: Reading[]
  measuring: InstrumentId | null
}>()

const emit = defineEmits<{ measure: [instrument: InstrumentId]; close: [] }>()

const tray = ref<HTMLElement | null>(null)

const tiles = computed(() =>
  INSTRUMENTS.map((instrument) => {
    const reading = props.readings.find((entry) => entry.instrument === instrument.id)
    return {
      ...instrument,
      icon: INSTRUMENT_ICONS[instrument.id],
      reading,
      busy: props.measuring === instrument.id,
      locked: Boolean(reading) || props.measuring !== null,
      title: reading ? `${instrument.name}: ${reading.value} ${reading.unit}` : instrument.name,
    }
  }),
)

function pick(tile: { id: InstrumentId; locked: boolean }) {
  if (tile.locked) return
  emit('measure', tile.id)
}

onMounted(() => {
  const first =
    tray.value?.querySelector<HTMLElement>('button[aria-disabled="false"]') ??
    tray.value?.querySelector<HTMLElement>('button')
  first?.focus()
})
</script>

<style scoped>
.tile {
  transition:
    background-color 0.3s var(--ease-glide),
    transform 0.2s var(--ease-glide),
    opacity 0.3s var(--ease-glide);
}

.tile:not([aria-disabled='true']):hover {
  background: var(--wash);
}

.tile:not([aria-disabled='true']):active {
  transform: scale(0.97);
}

.tile[aria-disabled='true'] {
  cursor: default;
}

.tile[aria-disabled='true']:not([data-done='true'], [aria-busy='true']) {
  opacity: 0.4;
}

.progress circle {
  fill: none;
  stroke: var(--patient);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: progress-fill var(--measure-ms) linear forwards;
}

@keyframes progress-fill {
  to {
    stroke-dashoffset: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tile {
    transition: none;
  }

  .progress circle {
    animation: none;
    stroke-dashoffset: 0;
    stroke-dasharray: 4 6;
  }
}
</style>
