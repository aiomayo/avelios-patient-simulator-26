<template>
  <div
    v-if="patient"
    class="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 pt-16 pb-6 sm:px-8 lg:h-dvh"
  >
    <header class="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
      <div class="flex min-w-0 items-center gap-5">
        <PatientAvatar :name="patient.name" :avatar="patient.avatar" size="lg" />
        <div class="min-w-0">
          <p class="label">Debrief · {{ patient.occupation }}, {{ patient.age }}</p>
          <h1 class="mt-1 text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl">
            {{ patient.name }}
          </h1>
        </div>
      </div>
      <nav class="flex items-center gap-x-5" aria-label="Next steps">
        <NuxtLink
          v-if="store.answer"
          to="/diagnosis"
          class="focus-ring text-sm font-medium text-muted hover:text-highlighted"
        >
          Edit diagnosis
        </NuxtLink>
        <NuxtLink :to="`/interview/${patient.id}`" class="button-ink focus-ring h-11 px-5">
          Interview again
        </NuxtLink>
      </nav>
    </header>

    <dl
      class="mt-6 grid grid-cols-2 gap-y-4 border-y border-hairline py-4 md:grid-cols-4"
      aria-label="Interview statistics"
    >
      <div
        v-for="tile in tiles"
        :key="tile.label"
        class="border-hairline md:px-6 md:not-first:border-l md:first:pl-0"
      >
        <dt class="label">{{ tile.label }}</dt>
        <dd class="numeric mt-1 text-2xl font-semibold tracking-tight">{{ tile.value }}</dd>
        <dd class="label">{{ tile.note }}</dd>
      </div>
    </dl>

    <section v-if="review" aria-label="Measurements">
      <dl class="grid grid-cols-2 gap-y-4 border-b border-hairline py-4 md:grid-cols-4">
        <div
          v-for="item in review"
          :key="item.instrument"
          class="border-hairline md:px-6 md:not-first:border-l md:first:pl-0"
        >
          <dt class="label">{{ item.label }}</dt>
          <dd class="numeric mt-1 text-2xl font-semibold tracking-tight whitespace-nowrap">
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

    <div
      class="mt-5 grid min-h-0 flex-1 gap-x-10 gap-y-6 lg:grid-cols-[3fr_2fr] lg:grid-rows-[minmax(0,1fr)]"
    >
      <DiagnosisReview
        class="min-h-0 lg:overflow-y-auto lg:[scrollbar-width:none]"
        :status="diagnosisStatus"
        :report="store.diagnosisReview"
        :error="diagnosisError"
        @retry="reviewDiagnosis"
      />
      <TranscriptStream class="-mx-2 h-[28rem] lg:-mt-5 lg:h-auto" :entries="transcript">
        <template #empty>
          <p class="text-sm text-muted">Nothing was said in this consultation.</p>
        </template>
      </TranscriptStream>
    </div>
  </div>
</template>

<script setup lang="ts">
import { DEBRIEF_DEFAULTS } from '~engine/config/debrief'
import { VITAL_VERDICT_LABELS } from '~engine/config/instruments'
import type { DiagnosisReport } from '~engine/domain/diagnosis'
import { finalTranscript, transcriptStats } from '~engine/domain/transcript'
import type { VitalReview } from '~engine/schemas/instrument'
import type { DiagnosisReviewStatus } from '~/components/DiagnosisReview.vue'

const store = useInterviewStore()

const patient = computed(() => (store.phase === 'ended' ? store.patient : null))
const transcript = computed(() => finalTranscript(store.entries))
const review = ref<VitalReview[] | null>(null)
const stats = computed(() => transcriptStats(store.entries, store.durationMs))
const diagnosisLoading = ref(false)
const diagnosisError = ref('')

const diagnosisStatus = computed<DiagnosisReviewStatus>(() => {
  if (store.diagnosisReview) return 'ready'
  if (!store.answer) return 'none'
  if (diagnosisError.value && !diagnosisLoading.value) return 'error'
  return 'loading'
})

async function reviewDiagnosis() {
  const patientId = store.patient?.id
  if (!patientId || !store.answer || store.diagnosisReview || diagnosisLoading.value) return
  diagnosisLoading.value = true
  diagnosisError.value = ''
  try {
    const report = await $fetch<DiagnosisReport>(`/api/cases/${patientId}/diagnosis-review`, {
      method: 'POST',
      body: {
        answer: store.answer,
        transcript: transcript.value.slice(-DEBRIEF_DEFAULTS.maxEntries),
        measured: [...new Set(store.readings.map((reading) => reading.instrument))],
      },
    })
    store.setDiagnosisReview(report)
  } catch (error) {
    diagnosisError.value = reviewFailure(error)
  } finally {
    diagnosisLoading.value = false
  }
}

function reviewFailure(error: unknown): string {
  const response = error as { data?: { message?: string }; statusMessage?: string }
  return response.data?.message || response.statusMessage || 'The review could not be generated.'
}

async function reviewVitals(patientId: string) {
  try {
    review.value = await $fetch<VitalReview[]>(`/api/cases/${patientId}/vitals-review`, {
      method: 'POST',
      body: { measured: store.readings.map((reading) => reading.instrument) },
    })
  } catch {
    review.value = null
  }
}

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
  await Promise.all([reviewVitals(store.patient.id), reviewDiagnosis()])
})

useHead({ title: 'Debrief' })
</script>
