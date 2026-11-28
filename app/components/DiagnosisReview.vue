<template>
  <section aria-labelledby="diagnosis-review-title">
    <div v-if="status === 'none'" class="grid justify-items-start gap-4">
      <h2 id="diagnosis-review-title" class="label">Diagnosis</h2>
      <p class="text-sm text-muted">No diagnosis recorded.</p>
      <NuxtLink to="/diagnosis" class="button-ink focus-ring h-11 px-5">Add a diagnosis</NuxtLink>
    </div>

    <div v-else-if="status === 'loading'" class="grid gap-3" role="status">
      <h2 id="diagnosis-review-title" class="label">Reviewing your diagnosis…</h2>
      <USkeleton class="h-9 w-24" aria-hidden="true" />
      <USkeleton class="h-4 w-3/4" aria-hidden="true" />
      <USkeleton class="h-4 w-1/2" aria-hidden="true" />
    </div>

    <div v-else-if="status === 'error'" class="grid justify-items-start gap-4">
      <h2 id="diagnosis-review-title" class="label">Diagnosis</h2>
      <p class="text-sm text-muted" role="alert">{{ error }}</p>
      <button type="button" class="button-ink focus-ring h-11 px-5" @click="emit('retry')">
        Try again
      </button>
    </div>

    <template v-else-if="report">
      <div
        class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-hairline pb-3"
      >
        <h2 id="diagnosis-review-title" class="flex items-baseline gap-3">
          <span class="label">Diagnosis</span>
          <span class="numeric text-2xl font-semibold tracking-tight">
            {{ report.score.percent }}%
          </span>
        </h2>
        <dl class="flex gap-4 text-right sm:gap-5">
          <div v-for="part in report.score.parts" :key="part.part">
            <dt class="label">{{ part.label }}</dt>
            <dd class="numeric text-sm font-medium">
              {{ Math.round(part.fraction * part.weight)
              }}<span class="text-muted">/{{ part.weight }}</span>
            </dd>
          </div>
        </dl>
      </div>

      <dl class="mt-3 grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
        <dt class="label pt-0.5">Yours</dt>
        <dd>
          <p class="flex items-start gap-1.5 font-medium">
            <UIcon
              :name="PRIMARY_LOOKS[report.primary.verdict].icon"
              class="mt-0.5 size-4 shrink-0"
              :class="PRIMARY_LOOKS[report.primary.verdict].tone"
            />
            <span>
              <span class="sr-only">{{ PRIMARY_VERDICT_LABELS[report.primary.verdict] }}:</span>
              {{ report.answer.diagnosis }}
            </span>
          </p>
          <p class="mt-1 text-muted">Case: {{ report.expected.diagnosis }}</p>
          <p v-if="report.primary.comment" class="mt-1 text-muted">
            {{ report.primary.comment }}
          </p>
        </dd>

        <template v-if="report.differentials.length || report.extraDifferentials.length">
          <dt class="label pt-0.5">Differentials</dt>
          <dd>
            <ul class="flex flex-wrap gap-x-4 gap-y-1">
              <li
                v-for="item in report.differentials"
                :key="item.id"
                class="inline-flex items-center gap-1.5"
              >
                <UIcon
                  :name="item.named ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
                  class="size-4 shrink-0"
                  :class="item.named ? 'text-patient' : 'text-student'"
                />
                <span class="sr-only">{{ item.named ? 'Named:' : 'Missed:' }}</span>
                {{ item.label }}
              </li>
              <li
                v-for="item in report.extraDifferentials"
                :key="item.given"
                class="inline-flex items-center gap-1.5 text-muted"
              >
                <UIcon
                  :name="item.plausible ? 'i-lucide-circle-plus' : 'i-lucide-circle-minus'"
                  class="size-4 shrink-0"
                />
                <span class="sr-only">{{ item.plausible ? 'Also plausible:' : 'Unlikely:' }}</span>
                {{ item.given }}
              </li>
            </ul>
          </dd>
        </template>

        <dt class="label pt-0.5">Reasoning</dt>
        <dd>
          <p class="font-medium">{{ RATING_LABELS[report.reasoning.rating] }}</p>
          <p v-if="report.reasoning.comment" class="mt-1 text-muted">
            {{ report.reasoning.comment }}
          </p>
        </dd>

        <template v-if="report.tip">
          <dt class="label pt-0.5">Next time</dt>
          <dd>{{ report.tip }}</dd>
        </template>
      </dl>
    </template>
  </section>
</template>

<script setup lang="ts">
import { RATING_LABELS } from '~engine/config/debrief'
import { PRIMARY_VERDICT_LABELS } from '~engine/config/diagnosis'
import type { DiagnosisReport } from '~engine/domain/diagnosis'
import type { PrimaryVerdict } from '~engine/schemas/diagnosis'

export type DiagnosisReviewStatus = 'none' | 'loading' | 'error' | 'ready'

defineProps<{
  status: DiagnosisReviewStatus
  report: DiagnosisReport | null
  error?: string
}>()

const emit = defineEmits<{ retry: [] }>()

const PRIMARY_LOOKS: Record<PrimaryVerdict, { icon: string; tone: string }> = {
  correct: { icon: 'i-lucide-circle-check', tone: 'text-patient' },
  close: { icon: 'i-lucide-circle-dashed', tone: 'text-muted' },
  incorrect: { icon: 'i-lucide-circle-x', tone: 'text-student' },
}
</script>
