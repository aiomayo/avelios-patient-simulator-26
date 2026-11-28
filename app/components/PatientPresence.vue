<template>
  <section class="presence flex flex-col px-2 lg:py-6" :class="{ spotlight }" aria-label="Patient">
    <PatientStage
      class="stage h-56 sm:h-64 lg:h-auto lg:min-h-48 lg:flex-1"
      :patient="patient"
      :track="patientTrack"
      :level="patientLevel"
      :cue="cue"
      :mood="patientMood"
      :body="patientBody"
      :moments="patientMoments"
      @frame="emit('frame', $event)"
    >
      <h1 class="truncate text-xl font-semibold tracking-tight">{{ patient.name }}</h1>
      <p class="label truncate">
        {{ patient.occupation }}, {{ patient.age }} · {{ patient.setting }}
      </p>
    </PatientStage>

    <div class="voice">
      <div class="min-h-0 overflow-hidden">
        <div class="mt-6 flex items-baseline justify-between">
          <p class="text-sm font-medium" role="status">{{ status }}</p>
          <p class="label flex items-center gap-3">
            <span class="flex items-center gap-1.5">
              <span class="size-1.5 rounded-full bg-patient" />{{ firstName }}
            </span>
            <span class="flex items-center gap-1.5">
              <span class="size-1.5 rounded-full bg-student" />You
            </span>
          </p>
        </div>
        <VoiceTrace class="mt-2" :patient-level="patientLevel" :student-level="studentLevel" />
      </div>
    </div>

    <div class="vitals max-lg:hidden" :inert="spotlight">
      <div class="min-h-0 overflow-hidden">
        <div class="mt-6 border-t border-hairline pt-6">
          <VitalsChart :readings="readings" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { avatarCue } from '~engine/domain/avatar'
import type { AvatarBody, AvatarFrame, AvatarMood } from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'
import type { Reading } from '~engine/schemas/instrument'

const props = defineProps<{
  patient: CaseSummary
  readings: Reading[]
  phase: InterviewPhase
  patientState: PatientState
  patientMood: AvatarMood
  patientBody: AvatarBody
  patientMoments: PatientMoment[]
  patientTrack: MediaStreamTrack | null
  studentSpeaking: boolean
  patientLevel: () => number
  studentLevel: () => number
  spotlight: boolean
}>()

const emit = defineEmits<{ frame: [frame: AvatarFrame] }>()

const cue = computed(() =>
  avatarCue({
    live: props.phase === 'live',
    patientState: props.patientState,
    studentSpeaking: props.studentSpeaking,
  }),
)

const firstName = computed(() => props.patient.name.split(' ')[0])

const status = computed(() => {
  if (props.phase === 'connecting') return 'Connecting'
  if (props.phase === 'waiting') return `Calling ${firstName.value} in`
  if (props.phase === 'reconnecting') return 'Reconnecting'
  if (props.patientState === 'speaking') return 'Speaking'
  if (props.patientState === 'thinking') return 'Thinking'
  return 'Listening'
})
</script>

<style scoped>
.stage {
  transition: height 0.7s var(--ease-glide);
}

.spotlight .stage {
  height: max(14rem, calc(100dvh - 23.5rem));
}

.voice {
  display: grid;
  grid-template-rows: 1fr;
  transition:
    grid-template-rows 0.7s var(--ease-glide),
    opacity 0.4s var(--ease-glide);
}

.spotlight .voice {
  grid-template-rows: 0fr;
  opacity: 0;
}

@media (min-width: 40rem) {
  .spotlight .stage {
    height: max(16rem, calc(100dvh - 23.5rem));
  }
}

@media (min-width: 64rem) {
  .spotlight .stage {
    height: auto;
  }

  .spotlight .voice {
    grid-template-rows: 1fr;
    opacity: 1;
  }

  .vitals {
    display: grid;
    grid-template-rows: 1fr;
    transition:
      grid-template-rows 0.7s var(--ease-glide),
      opacity 0.4s var(--ease-glide);
  }

  .spotlight .vitals {
    grid-template-rows: 0fr;
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage,
  .voice,
  .vitals {
    transition: none;
  }
}
</style>
