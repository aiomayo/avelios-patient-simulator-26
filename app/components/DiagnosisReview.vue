<template>
  <section class="glass rounded-3xl" aria-labelledby="diagnosis-review-title">
    <div v-if="status === 'none'" class="flex flex-wrap items-center justify-between gap-4 p-6">
      <div>
        <h2 id="diagnosis-review-title" class="font-semibold tracking-tight">Diagnosis</h2>
        <p class="mt-1 text-sm text-muted">No diagnosis recorded.</p>
      </div>
      <NuxtLink to="/diagnosis" class="button-ink focus-ring h-11 px-5">Add a diagnosis</NuxtLink>
    </div>

    <div v-else-if="status === 'loading'" class="grid gap-4 p-6 sm:p-8" role="status">
      <h2 id="diagnosis-review-title" class="label">Reviewing your diagnosis…</h2>
      <div class="flex items-center gap-6">
        <USkeleton class="h-14 w-28" aria-hidden="true" />
        <USkeleton class="h-2 flex-1" aria-hidden="true" />
      </div>
      <div class="grid gap-6 md:grid-cols-3" aria-hidden="true">
        <USkeleton v-for="n in 3" :key="n" class="h-20" />
      </div>
    </div>

    <div
      v-else-if="status === 'error'"
      class="flex flex-wrap items-center justify-between gap-4 p-6"
    >
      <div>
        <h2 id="diagnosis-review-title" class="font-semibold tracking-tight">Diagnosis</h2>
        <p class="mt-1 text-sm text-muted" role="alert">{{ error }}</p>
      </div>
      <button type="button" class="button-ink focus-ring h-11 px-5" @click="emit('retry')">
        Try again
      </button>
    </div>

    <template v-else-if="report">
      <div class="grid gap-6 p-6 sm:p-8 md:grid-cols-[auto_minmax(0,1fr)] md:items-end md:gap-10">
        <div>
          <h2 id="diagnosis-review-title" class="label">Diagnosis score</h2>
          <p class="numeric mt-1 text-6xl leading-none font-semibold tracking-tight">
            {{ report.score.percent }}<span class="text-3xl text-muted">%</span>
          </p>
        </div>
        <ul class="flex gap-4" aria-label="Score by part">
          <li
            v-for="part in report.score.parts"
            :key="part.part"
            :style="{ flexGrow: part.weight, flexBasis: 0 }"
          >
            <div class="h-2 overflow-hidden rounded-full bg-(--glass-edge)">
              <div
                class="h-full rounded-full bg-patient"
                :style="{ width: `${Math.round(part.fraction * 100)}%` }"
              />
            </div>
            <p class="mt-2 flex flex-wrap gap-x-1.5 text-xs">
              <span class="text-muted">{{ part.label }}</span>
              <span class="numeric font-medium">
                {{ Math.round(part.fraction * part.weight) }}/{{ part.weight }}
              </span>
            </p>
          </li>
        </ul>
      </div>

      <div class="grid border-t border-hairline md:grid-cols-3">
        <article class="grid content-start gap-2 p-6 sm:px-8">
          <header class="flex items-center justify-between gap-3">
            <h3 class="label">Your diagnosis</h3>
            <span class="chip" :class="TONES[PRIMARY_TONE[report.primary.verdict]]">
              <UIcon :name="PRIMARY_ICON[report.primary.verdict]" class="size-3.5" />
              {{ PRIMARY_VERDICT_LABELS[report.primary.verdict] }}
            </span>
          </header>
          <p class="text-lg leading-snug font-semibold tracking-tight">
            {{ report.answer.diagnosis }}
          </p>
          <p class="text-sm text-muted">Case: {{ report.expected.diagnosis }}</p>
          <p v-if="report.primary.comment" class="text-sm">{{ report.primary.comment }}</p>
        </article>

        <article
          class="grid content-start gap-2 border-t border-hairline p-6 sm:px-8 md:border-t-0 md:border-l"
        >
          <header class="flex items-center justify-between gap-3">
            <h3 class="label">Differentials</h3>
            <span v-if="report.differentials.length" class="numeric text-sm text-muted">
              {{ namedCount }}/{{ report.differentials.length }} named
            </span>
          </header>
          <ul class="grid gap-1.5 text-sm">
            <li v-for="item in report.differentials" :key="item.id" class="flex items-start gap-2">
              <UIcon
                :name="item.named ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
                class="mt-0.5 size-4 shrink-0"
                :class="item.named ? 'text-patient' : 'text-student'"
              />
              <span class="sr-only">{{ item.named ? 'Named:' : 'Missed:' }}</span>
              {{ item.label }}
            </li>
            <li
              v-for="item in report.extraDifferentials"
              :key="item.given"
              class="flex items-start gap-2 text-muted"
            >
              <UIcon
                :name="item.plausible ? 'i-lucide-circle-plus' : 'i-lucide-circle-minus'"
                class="mt-0.5 size-4 shrink-0"
              />
              <span class="sr-only">{{ item.plausible ? 'Also plausible:' : 'Unlikely:' }}</span>
              {{ item.given }}
            </li>
          </ul>
        </article>

        <article
          class="grid content-start gap-2 border-t border-hairline p-6 sm:px-8 md:border-t-0 md:border-l"
        >
          <header class="flex items-center justify-between gap-3">
            <h3 class="label">Reasoning</h3>
            <span class="chip" :class="TONES[RATING_TONE[report.reasoning.rating]]">
              {{ RATING_LABELS[report.reasoning.rating] }}
            </span>
          </header>
          <p v-if="report.reasoning.comment" class="text-sm">{{ report.reasoning.comment }}</p>
        </article>
      </div>

      <p
        v-if="report.tip"
        class="flex items-start gap-3 border-t border-hairline px-6 py-5 text-sm sm:px-8"
      >
        <UIcon name="i-lucide-lightbulb" class="mt-0.5 size-4 shrink-0 text-patient" />
        <span><span class="font-semibold">Next time:</span> {{ report.tip }}</span>
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { RATING_LABELS } from '~engine/config/debrief'
import { PRIMARY_VERDICT_LABELS } from '~engine/config/diagnosis'
import type { DiagnosisReport } from '~engine/domain/diagnosis'
import type { Rating } from '~engine/schemas/debrief'
import type { PrimaryVerdict } from '~engine/schemas/diagnosis'

export type DiagnosisReviewStatus = 'none' | 'loading' | 'error' | 'ready'

type Tone = 'good' | 'middle' | 'poor'

const props = defineProps<{
  status: DiagnosisReviewStatus
  report: DiagnosisReport | null
  error?: string
}>()

const emit = defineEmits<{ retry: [] }>()

const TONES: Record<Tone, string> = {
  good: 'text-patient bg-patient/12',
  middle: 'text-muted bg-(--glass-edge)',
  poor: 'text-student bg-student/12',
}

const PRIMARY_TONE: Record<PrimaryVerdict, Tone> = {
  correct: 'good',
  close: 'middle',
  incorrect: 'poor',
}

const PRIMARY_ICON: Record<PrimaryVerdict, string> = {
  correct: 'i-lucide-check',
  close: 'i-lucide-circle-dashed',
  incorrect: 'i-lucide-x',
}

const RATING_TONE: Record<Rating, Tone> = {
  strong: 'good',
  competent: 'middle',
  developing: 'poor',
}

const namedCount = computed(
  () => props.report?.differentials.filter((item) => item.named).length ?? 0,
)
</script>

<style scoped>
.chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem 0.625rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.25rem;
}
</style>
