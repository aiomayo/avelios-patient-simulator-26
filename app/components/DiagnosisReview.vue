<template>
  <section
    class="glass overflow-hidden rounded-[2rem]"
    aria-labelledby="diagnosis-review-title"
    :aria-busy="status === 'loading'"
  >
    <Transition name="review-swap" mode="out-in">
      <div
        v-if="status === 'none'"
        key="none"
        class="flex flex-wrap items-center justify-between gap-4 p-6 sm:px-8"
      >
        <div>
          <h2 id="diagnosis-review-title" class="font-semibold tracking-tight">Diagnosis</h2>
          <p class="mt-1 text-sm text-muted">No diagnosis recorded.</p>
        </div>
        <NuxtLink to="/diagnosis" class="button-ink focus-ring h-11 px-5">Add a diagnosis</NuxtLink>
      </div>

      <div
        v-else-if="status === 'error'"
        key="error"
        class="flex flex-wrap items-center justify-between gap-4 p-6 sm:px-8"
      >
        <div>
          <h2 id="diagnosis-review-title" class="font-semibold tracking-tight">Diagnosis</h2>
          <p class="mt-1 text-sm text-muted" role="alert">{{ error }}</p>
        </div>
        <button type="button" class="button-ink focus-ring h-11 px-5" @click="emit('retry')">
          Try again
        </button>
      </div>

      <div v-else-if="status === 'loading' || !report" key="loading" role="status">
        <div
          class="grid gap-6 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-8 sm:p-8"
        >
          <svg viewBox="0 0 120 120" class="size-24" aria-hidden="true">
            <circle class="ring-track" cx="60" cy="60" r="52" />
            <circle class="ring-scan" cx="60" cy="60" r="52" pathLength="100" />
          </svg>
          <div class="grid gap-3">
            <h2 id="diagnosis-review-title" class="label">Reviewing your diagnosis</h2>
            <span class="bone h-6 w-3/5" style="--i: 0" />
            <span class="bone h-6 w-2/5" style="--i: 1" />
            <span class="bone mt-1 h-3.5 w-4/5" style="--i: 2" />
          </div>
        </div>
        <div class="grid border-t border-hairline md:grid-cols-2" aria-hidden="true">
          <div
            v-for="column in 2"
            :key="column"
            class="grid content-start gap-4 p-6 sm:px-8"
            :class="column === 2 && 'border-t border-hairline md:border-t-0 md:border-l'"
          >
            <span class="bone h-4 w-28" :style="{ '--i': column + 2 }" />
            <div v-for="row in 3" :key="row" class="flex items-start gap-3">
              <span
                class="bone size-5 shrink-0 rounded-full"
                :style="{ '--i': column + row + 2 }"
              />
              <div class="grid flex-1 gap-2">
                <span class="bone h-3.5 w-1/2" :style="{ '--i': column + row + 2 }" />
                <span class="bone h-3 w-5/6" :style="{ '--i': column + row + 3 }" />
              </div>
            </div>
          </div>
        </div>
        <div class="grid gap-3 border-t border-hairline bg-wash p-6 sm:px-8" aria-hidden="true">
          <span class="bone h-4 w-24" style="--i: 6" />
          <span class="bone h-3.5 w-3/4" style="--i: 7" />
          <span class="bone h-3.5 w-2/3" style="--i: 8" />
        </div>
      </div>

      <div v-else key="ready">
        <header
          class="rise grid gap-6 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-8 sm:p-8"
          style="--i: 0"
        >
          <UTooltip :text="breakdown">
            <div
              class="focus-ring relative size-24 rounded-full"
              :data-tone="scoreTone"
              tabindex="0"
            >
              <svg viewBox="0 0 120 120" class="size-full -rotate-90" aria-hidden="true">
                <circle class="ring-track" cx="60" cy="60" r="52" />
                <circle
                  class="ring-arc"
                  cx="60"
                  cy="60"
                  r="52"
                  pathLength="100"
                  :style="{ strokeDashoffset: 100 - shownPercent }"
                />
              </svg>
              <p class="absolute inset-0 grid place-content-center text-center">
                <span
                  class="numeric text-2xl leading-none font-semibold tracking-tight"
                  aria-hidden="true"
                >
                  {{ shownPercent }}<span class="text-sm text-muted">%</span>
                </span>
                <span class="sr-only"
                  >Score {{ report.score.percent }} percent. {{ breakdown }}</span
                >
              </p>
            </div>
          </UTooltip>

          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 id="diagnosis-review-title" class="text-sm font-semibold tracking-tight">
                Working diagnosis
              </h2>
              <span class="chip" :data-tone="PRIMARY_VERDICT_TONES[report.primary.verdict]">
                <UIcon :name="PRIMARY_ICON[report.primary.verdict]" class="size-3.5" />
                {{ PRIMARY_VERDICT_LABELS[report.primary.verdict] }}
              </span>
            </div>
            <dl class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5">
              <dt class="label">You wrote</dt>
              <dd
                class="text-lg leading-snug font-semibold tracking-tight break-words"
                :class="report.primary.verdict === 'incorrect' && 'text-muted'"
              >
                {{ report.answer.diagnosis }}
              </dd>
              <dt class="label">Case</dt>
              <dd class="text-lg leading-snug font-semibold tracking-tight">
                {{ report.expected.diagnosis }}
              </dd>
            </dl>
            <p v-if="report.primary.comment" class="mt-3 max-w-prose text-sm text-toned">
              {{ report.primary.comment }}
            </p>
          </div>
        </header>

        <div class="grid border-t border-hairline md:grid-cols-2">
          <article class="rise p-6 sm:px-8" style="--i: 1">
            <header class="flex items-baseline justify-between gap-3">
              <h3 class="text-sm font-semibold tracking-tight">Differentials</h3>
            </header>
            <ul v-if="report.differentials.length" class="mt-4 grid gap-3.5">
              <li
                v-for="(item, index) in report.differentials"
                :key="item.id"
                class="rise flex items-start gap-3"
                :style="{ '--i': index * 0.6 + 1.6 }"
              >
                <UIcon
                  :name="item.named ? 'i-lucide-circle-check' : 'i-lucide-circle-dashed'"
                  class="mt-px size-5 shrink-0"
                  :class="item.named ? 'text-patient' : 'text-dimmed'"
                />
                <div class="min-w-0">
                  <p class="text-sm font-medium">
                    <span class="sr-only">{{ item.named ? 'Named:' : 'Missed:' }}</span>
                    {{ item.label }}
                  </p>
                  <p v-if="item.clue" class="mt-0.5 text-[0.8125rem] leading-snug text-muted">
                    {{ item.clue }}
                  </p>
                </div>
              </li>
            </ul>
            <p v-else class="mt-4 text-sm text-muted">This case has no set differentials.</p>
            <div
              v-if="report.extraDifferentials.length"
              class="mt-5 flex flex-wrap items-center gap-1.5"
            >
              <span class="label mr-1">You also listed</span>
              <UTooltip
                v-for="item in report.extraDifferentials"
                :key="item.given"
                :text="item.plausible ? 'Reasonable here' : 'Unlikely here'"
              >
                <span
                  class="extra focus-ring"
                  :class="!item.plausible && 'text-muted'"
                  tabindex="0"
                >
                  <UIcon
                    :name="item.plausible ? 'i-lucide-plus' : 'i-lucide-minus'"
                    class="size-3"
                  />
                  <span class="sr-only">{{ item.plausible ? 'Reasonable:' : 'Unlikely:' }}</span>
                  {{ item.given }}
                </span>
              </UTooltip>
            </div>
          </article>

          <article
            class="rise border-t border-hairline p-6 sm:px-8 md:border-t-0 md:border-l"
            style="--i: 2"
          >
            <header class="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h3 class="text-sm font-semibold tracking-tight">Reasoning</h3>
              <span class="chip" :data-tone="REASONING_TONES[report.reasoning.rating]">
                {{ RATING_LABELS[report.reasoning.rating] }}
              </span>
            </header>
            <p v-if="report.reasoning.comment" class="mt-4 max-w-prose text-sm text-toned">
              {{ report.reasoning.comment }}
            </p>
          </article>
        </div>

        <article
          v-if="report.treatment.results.length"
          class="rise border-t border-hairline p-6 sm:px-8"
          style="--i: 2.5"
          aria-labelledby="treatment-review-title"
        >
          <header class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 id="treatment-review-title" class="text-sm font-semibold tracking-tight">
              Treatment
            </h3>
            <p v-if="!report.answer.medications.length" class="text-sm text-muted">
              You chose no medicines.
            </p>
          </header>
          <ul class="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2">
            <li
              v-for="(item, index) in report.treatment.results"
              :key="item.id"
              class="rise flex items-start gap-3"
              :style="{ '--i': index * 0.4 + 3 }"
            >
              <span class="treatment-thumb">
                <img v-if="item.image" :src="item.image" alt="" loading="lazy" decoding="async" />
                <UIcon v-else :name="MEDICATION_FORM_ICONS[item.form]" class="size-5" />
                <span class="treatment-badge" :class="treatmentLook(item).tone">
                  <UIcon :name="treatmentLook(item).icon" class="size-4" />
                </span>
              </span>
              <div class="min-w-0">
                <p class="flex flex-wrap items-baseline gap-x-2 text-sm font-medium">
                  <span :class="!item.picked && item.role !== 'indicated' && 'text-muted'">
                    {{ item.name }}
                  </span>
                  <span class="text-xs font-medium" :class="treatmentLook(item).tone">
                    {{ TREATMENT_VERDICT_LABELS[item.role][item.picked ? 'picked' : 'skipped'] }}
                  </span>
                </p>
                <p class="mt-0.5 text-[0.8125rem] leading-snug text-muted">
                  {{ item.rationale }}
                </p>
              </div>
            </li>
          </ul>
        </article>

        <footer
          v-if="report.nextSteps.length || report.expected.teachingPoint"
          class="rise grid gap-6 border-t border-hairline bg-wash p-6 sm:px-8 md:grid-cols-2"
          style="--i: 3"
        >
          <div v-if="report.nextSteps.length">
            <h3 class="text-sm font-semibold tracking-tight">Next time</h3>
            <ol class="mt-3 grid gap-2.5">
              <li
                v-for="(step, index) in report.nextSteps"
                :key="step"
                class="flex items-start gap-3 text-sm"
              >
                <span class="numeric w-3 flex-none text-muted" aria-hidden="true">{{
                  index + 1
                }}</span>
                <span>{{ step }}</span>
              </li>
            </ol>
          </div>
          <div v-if="report.expected.teachingPoint">
            <h3 class="text-sm font-semibold tracking-tight">Key point</h3>
            <p class="mt-3 max-w-prose text-sm text-muted">{{ report.expected.teachingPoint }}</p>
          </div>
        </footer>
      </div>
    </Transition>
  </section>
</template>

<script setup lang="ts">
import { RATING_LABELS } from '~engine/config/debrief'
import {
  PRIMARY_VERDICT_LABELS,
  PRIMARY_VERDICT_TONES,
  REASONING_TONES,
} from '~engine/config/diagnosis'
import { TREATMENT_VERDICT_LABELS } from '~engine/config/medications'
import { diagnosisScoreTone } from '~engine/domain/diagnosis'
import type { DiagnosisReport, PrimaryVerdict } from '~engine/schemas/diagnosis'

export type DiagnosisReviewStatus = 'none' | 'loading' | 'error' | 'ready'

const SCORE_COUNT_MS = 1100
const SCORE_COUNT_DELAY_MS = 250

const props = defineProps<{
  status: DiagnosisReviewStatus
  report: DiagnosisReport | null
  error?: string
}>()

const emit = defineEmits<{ retry: [] }>()

const PRIMARY_ICON: Record<PrimaryVerdict, string> = {
  correct: 'i-lucide-check',
  close: 'i-lucide-circle-dashed',
  incorrect: 'i-lucide-x',
}

const scoreTone = computed(() => diagnosisScoreTone(props.report?.score.percent ?? 0))

const breakdown = computed(() =>
  (props.report?.score.parts ?? [])
    .map((part) => `${part.label} ${Math.round(part.fraction * part.weight)}/${part.weight}`)
    .join(' · '),
)

const shownPercent = ref(0)
let frame = 0

function countTo(target: number) {
  cancelAnimationFrame(frame)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shownPercent.value = target
    return
  }
  shownPercent.value = 0
  const start = performance.now() + SCORE_COUNT_DELAY_MS
  const tick = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - start) / SCORE_COUNT_MS))
    shownPercent.value = Math.round(target * (1 - (1 - progress) ** 3))
    if (progress < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

const readyPercent = computed(() =>
  props.status === 'ready' && props.report ? props.report.score.percent : null,
)

onMounted(() => {
  watch(
    readyPercent,
    (percent) => {
      if (percent === null) shownPercent.value = 0
      else countTo(percent)
    },
    { immediate: true, flush: 'post' },
  )
})

onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<style scoped>
[data-tone='good'] {
  --tone: var(--patient);
}

[data-tone='middle'] {
  --tone: var(--ui-text-toned);
}

[data-tone='poor'] {
  --tone: var(--student);
}

.chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem 0.625rem;
  border-radius: 9999px;
  background: color-mix(in oklch, var(--tone) 12%, transparent);
  color: var(--tone);
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.25rem;
}

.ring-track {
  fill: none;
  stroke: var(--glass-edge);
  stroke-width: 8;
}

.ring-arc {
  fill: none;
  stroke: var(--tone);
  stroke-width: 8;
  stroke-linecap: round;
  stroke-dasharray: 100;
}

.ring-scan {
  fill: none;
  stroke: color-mix(in oklch, var(--patient) 55%, transparent);
  stroke-width: 8;
  stroke-linecap: round;
  stroke-dasharray: 18 82;
  transform-origin: center;
  animation: ring-scan 1.4s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
}

.bone {
  display: block;
  border-radius: 0.375rem;
  background: linear-gradient(100deg, transparent 30%, rgb(255 255 255 / 0.75) 50%, transparent 70%)
    var(--glass-edge);
  background-size: 250% 100%;
  background-repeat: no-repeat;
  animation: bone-sweep 1.8s var(--ease-glide) infinite;
  animation-delay: calc(var(--i, 0) * 70ms);
}

.rise {
  animation: rise 0.6s var(--ease-glide) both;
  animation-delay: calc(var(--i, 0) * 90ms);
}

.treatment-thumb {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.625rem;
  background: var(--glass-edge);
  color: var(--ui-text-muted);
}

.treatment-thumb img {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.treatment-badge {
  position: absolute;
  right: -0.375rem;
  bottom: -0.375rem;
  display: grid;
  place-items: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  background: var(--ui-bg);
  box-shadow: 0 0 0 2px var(--ui-bg);
}

.extra {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem 0.5rem;
  border-radius: 9999px;
  background: var(--glass-edge);
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.25rem;
}

.review-swap-enter-active,
.review-swap-leave-active {
  transition:
    opacity 0.3s var(--ease-glide),
    filter 0.3s var(--ease-glide);
}

.review-swap-enter-from,
.review-swap-leave-to {
  opacity: 0;
  filter: blur(4px);
}

@keyframes ring-scan {
  to {
    transform: rotate(360deg);
  }
}

@keyframes bone-sweep {
  from {
    background-position: 130% 0;
  }

  to {
    background-position: -30% 0;
  }
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ring-scan,
  .bone,
  .rise {
    animation: none;
  }

  .review-swap-enter-active,
  .review-swap-leave-active {
    transition: none;
  }
}
</style>
