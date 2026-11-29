<template>
  <NuxtLink
    :to="{ path: '/debrief', query: { session: session.id } }"
    class="focus-ring grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 -mx-4 rounded-2xl px-4 py-4 -outline-offset-2 transition-colors duration-150 hover:bg-wash active:bg-wash md:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]"
  >
    <div class="flex items-center gap-4">
      <PatientAvatar :name="session.patient.name" :avatar="session.patient.avatar" />
      <div class="min-w-0">
        <p class="truncate font-semibold tracking-tight">{{ session.patient.name }}</p>
        <p class="label truncate">
          {{ session.diagnosis ?? 'No diagnosis given' }}
        </p>
      </div>
    </div>
    <div
      class="label max-md:order-last max-md:col-span-full max-md:flex max-md:justify-between md:contents"
    >
      <p class="truncate">
        <time :datetime="session.createdAt">{{ formatSessionDate(session.createdAt) }}</time>
        <span class="numeric"> · {{ formatClock(session.durationMs) }}</span>
      </p>
      <p class="flex items-center gap-2">
        <template v-if="score">
          <UIcon :name="score.icon" class="size-4.5 shrink-0" :class="score.tone" />
          <span class="numeric">{{ score.percent }}%</span>
        </template>
        <span v-else>Not scored</span>
      </p>
    </div>
    <UIcon name="i-lucide-chevron-right" class="size-4 text-muted" />
  </NuxtLink>
</template>

<script setup lang="ts">
import { diagnosisScoreTone } from '~engine/domain/diagnosis'
import type { DiagnosisTone } from '~engine/schemas/diagnosis'
import type { SessionSummary } from '~engine/schemas/session'

const SCORE_LOOKS: Record<DiagnosisTone, { icon: string; tone: string }> = {
  good: { icon: 'i-lucide-circle-check', tone: 'text-patient' },
  middle: { icon: 'i-lucide-circle-dot', tone: 'text-toned' },
  poor: { icon: 'i-lucide-circle-x', tone: 'text-student' },
}

const props = defineProps<{ session: SessionSummary }>()

const score = computed(() => {
  const percent = props.session.scorePercent
  if (percent === null) return null
  return { ...SCORE_LOOKS[diagnosisScoreTone(percent)], percent: Math.round(percent) }
})
</script>
