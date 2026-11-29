<template>
  <div v-if="patient" class="mx-auto max-w-5xl px-5 pt-16 pb-16 sm:px-8">
    <header class="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
      <div class="flex min-w-0 items-center gap-5">
        <PatientAvatar :name="patient.name" :avatar="patient.avatar" size="lg" />
        <div class="min-w-0">
          <p class="label">
            Debrief · {{ patient.occupation }}, {{ patient.age }}
            <template v-if="recordedOn"> · {{ recordedOn }}</template>
          </p>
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

    <DiagnosisReview
      class="mt-10"
      :status="diagnosisStatus"
      :report="store.diagnosisReview"
      :error="diagnosisError"
      @retry="reviewDiagnosis"
    />

    <div class="mt-12 grid gap-10">
      <section aria-labelledby="conversation-title">
        <h2 id="conversation-title" class="font-semibold tracking-tight">Conversation</h2>
        <dl
          class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-hairline pt-4 sm:grid-cols-4"
        >
          <div v-for="tile in tiles" :key="tile.label">
            <dt class="label">{{ tile.label }}</dt>
            <dd class="numeric mt-1 text-2xl font-semibold tracking-tight">{{ tile.value }}</dd>
            <dd class="label">{{ tile.note }}</dd>
          </div>
        </dl>
      </section>

      <section v-if="review" aria-labelledby="vitals-title">
        <h2 id="vitals-title" class="font-semibold tracking-tight">Vitals</h2>
        <dl
          class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-hairline pt-4 sm:grid-cols-4"
        >
          <div v-for="item in review" :key="item.instrument">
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
            <dd class="label">
              <UTooltip :text="item.rationale">
                <span class="inline-flex items-center gap-1" tabindex="0">
                  <UIcon
                    :name="VERDICT_LOOKS[item.verdict].icon"
                    class="size-3.5 shrink-0"
                    :class="VERDICT_LOOKS[item.verdict].tone"
                  />
                  {{ VITAL_VERDICT_LABELS[item.verdict] }}
                </span>
              </UTooltip>
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <section class="mt-12" aria-labelledby="transcript-title">
      <div class="flex items-baseline justify-between gap-4 border-b border-hairline pb-3">
        <h2 id="transcript-title" class="font-semibold tracking-tight">Transcript</h2>
        <p class="label">
          {{ transcript.length }} {{ transcript.length === 1 ? 'line' : 'lines' }}
        </p>
      </div>
      <TranscriptLines v-if="transcript.length" class="mt-6" :entries="transcript" />
      <p v-else class="mt-6 text-sm text-muted">Nothing was said in this consultation.</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { DEBRIEF_DEFAULTS } from '~engine/config/debrief'
import { VITAL_VERDICT_LABELS } from '~engine/config/instruments'
import { finalTranscript, transcriptStats } from '~engine/domain/transcript'
import type { DiagnosisReport } from '~engine/schemas/diagnosis'
import type { VitalReview } from '~engine/schemas/instrument'
import type { SessionRecord } from '~engine/schemas/session'
import type { DiagnosisReviewStatus } from '~/components/DiagnosisReview.vue'

const store = useInterviewStore()
const route = useRoute()

const patient = computed(() => (store.phase === 'ended' ? store.patient : null))
const transcript = computed(() => finalTranscript(store.entries))
const review = computed(() => store.vitalsReview)
const recordedOn = computed(() => (store.recordedAt ? formatSessionDate(store.recordedAt) : ''))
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
  if (store.vitalsReview) return
  try {
    const vitals = await $fetch<VitalReview[]>(`/api/cases/${patientId}/vitals-review`, {
      method: 'POST',
      body: { measured: store.readings.map((reading) => reading.instrument) },
    })
    store.setVitalsReview(vitals)
  } catch {
    return
  }
}

async function openSession(id: string): Promise<boolean> {
  try {
    store.load(await $fetch<SessionRecord>(`/api/sessions/${encodeURIComponent(id)}`))
    return true
  } catch {
    return false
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
  const sessionId = typeof route.query.session === 'string' ? route.query.session : ''
  if (sessionId && sessionId !== store.sessionId) {
    if (!(await openSession(sessionId))) return await navigateTo('/history')
  } else if (!store.restore()) {
    return await navigateTo('/')
  }
  if (!store.patient) return await navigateTo('/')
  await Promise.all([reviewVitals(store.patient.id), reviewDiagnosis()])
})

useHead({ title: 'Debrief' })
</script>
