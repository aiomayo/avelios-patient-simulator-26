<template>
  <dl class="flex flex-wrap gap-x-7 gap-y-3" aria-label="Measured vitals">
    <div v-for="slot in slots" :key="slot.id">
      <dt class="label flex items-center gap-1.5">
        <UIcon
          :name="slot.icon"
          class="icon size-3.5 shrink-0"
          :class="slot.reading ? 'text-patient' : ''"
          aria-hidden="true"
        />
        {{ slot.label }}
      </dt>
      <dd
        v-if="slot.reading"
        class="reading numeric text-lg font-semibold tracking-tight whitespace-nowrap"
      >
        {{ slot.reading.value }}
        <span class="text-xs font-normal text-muted">{{ slot.reading.unit }}</span>
      </dd>
      <dd v-else class="text-lg font-semibold tracking-tight text-dimmed">
        <span aria-hidden="true">–</span>
        <span class="sr-only">Not measured</span>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { INSTRUMENTS } from '~engine/config/instruments'
import type { Reading } from '~engine/schemas/instrument'

const props = defineProps<{ readings: Reading[] }>()

const slots = computed(() =>
  INSTRUMENTS.map((instrument) => ({
    id: instrument.id,
    label: instrument.measures,
    icon: INSTRUMENT_ICONS[instrument.id],
    reading: props.readings.find((reading) => reading.instrument === instrument.id),
  })),
)
</script>

<style scoped>
.icon {
  transition: color 0.3s var(--ease-glide);
}

.reading {
  animation: reading-in 0.6s var(--ease-glide) both;
}

@keyframes reading-in {
  from {
    opacity: 0;
    transform: translateY(0.4rem);
    filter: blur(4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .icon {
    transition: none;
  }

  .reading {
    animation: none;
  }
}
</style>
