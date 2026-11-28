<template>
  <div v-if="patient" class="mx-auto flex h-dvh max-w-5xl flex-col px-5 pt-24 pb-10 sm:px-8">
    <p class="label">Debrief</p>
    <h1 class="mt-2 text-5xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
      {{ patient.name }}
    </h1>

    <dl
      class="mt-8 grid grid-cols-2 gap-y-5 border-y border-hairline py-5 md:grid-cols-4"
      aria-label="Interview statistics"
    >
      <div
        v-for="tile in tiles"
        :key="tile.label"
        class="border-hairline md:px-6 md:not-first:border-l md:first:pl-0"
      >
        <dt class="label">{{ tile.label }}</dt>
        <dd class="numeric mt-1 text-3xl font-semibold tracking-tight">{{ tile.value }}</dd>
        <dd class="label">{{ tile.note }}</dd>
      </div>
    </dl>

    <section v-if="review" aria-label="Measurements">
      <dl class="grid grid-cols-2 gap-y-5 border-b border-hairline py-5 md:grid-cols-4">
        <div
          v-for="item in review"
          :key="item.instrument"
          class="border-hairline md:px-6 md:not-first:border-l md:first:pl-0"
        >
          <dt class="label">{{ item.label }}</dt>
          <dd class="numeric mt-1 text-3xl font-semibold tracking-tight whitespace-nowrap">
            <template v-if="item.reading">
              {{ item.reading.value }}
              <span class="text-xs font-normal text-muted">{{ item.reading.unit }}</span>
            </template>
            <template v-else>
              <span class="text-dimmed" aria-hidden="true">–</span>
              <span class="sr-only">Not measured</span>
            </template>
          </dd>
          <dd class="label mt-1">
            <UTooltip :text="item.rationale">
              <span class="inline-flex items-center gap-1.5" tabindex="0">
                <UIcon
                  :name="VERDICT_LOOKS[item.verdict].icon"
                  class="size-4 shrink-0"
                  :class="VERDICT_LOOKS[item.verdict].tone"
                />
                {{ VITAL_VERDICT_LABELS[item.verdict] }}
              </span>
            </UTooltip>
          </dd>
        </div>
      </dl>
    </section>

    <TranscriptStream class="-mx-2 mt-6" :entries="transcript" :patient-name="firstName">
      <template #empty>
        <p class="text-sm text-muted">Nothing was said in this consultation.</p>
      </template>
    </TranscriptStream>

    <div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
      <NuxtLink :to="`/interview/${patient.id}`" class="button-ink focus-ring h-11 px-5">
        Interview again
      </NuxtLink>
      <NuxtLink to="/" class="focus-ring text-sm font-medium text-muted hover:text-highlighted">
        All patients
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { VITAL_VERDICT_LABELS } from '~engine/config/instruments'
import { finalTranscript, transcriptStats } from '~engine/domain/transcript'
import type { VitalReview } from '~engine/schemas/instrument'

const store = useInterviewStore()

const patient = computed(() => (store.phase === 'ended' ? store.patient : null))
const firstName = computed(() => patient.value?.name.split(' ')[0] ?? '')
const transcript = computed(() => finalTranscript(store.entries))
const review = ref<VitalReview[] | null>(null)
const stats = computed(() => transcriptStats(store.entries, store.durationMs))

const tiles = computed(() => [
  { label: 'Duration', value: formatClock(stats.value.durationMs), note: 'minutes' },
  {
    label: 'Questions',
    value: String(stats.value.questions),
    note: `${stats.value.openQuestions} open, ${stats.value.closedQuestions} closed`,
  },
  {
    label: 'Your turns',
    value: String(stats.value.studentTurns),
    note: `${stats.value.studentWords} words`,
  },
  {
    label: 'You spoke',
    value: `${Math.round(stats.value.studentShare * 100)}%`,
    note: 'of all words',
  },
])

onMounted(async () => {
  if (!store.restore() || !store.patient) return await navigateTo('/')
  try {
    review.value = await $fetch<VitalReview[]>(`/api/cases/${store.patient.id}/vitals-review`, {
      method: 'POST',
      body: { measured: store.readings.map((reading) => reading.instrument) },
    })
  } catch {
    review.value = null
  }
})

useHead({ title: 'Debrief' })
</script>
