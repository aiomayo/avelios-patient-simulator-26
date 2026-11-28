<template>
  <section class="flex flex-col px-2 lg:py-6" aria-label="Patient">
    <PatientStage
      class="h-56 sm:h-64 lg:h-auto lg:min-h-48 lg:flex-1"
      :patient="patient"
      :track="patientTrack"
      :level="patientLevel"
      :cue="cue"
      :mood="patientMood"
      :body="patientBody"
      :moments="patientMoments"
    >
      <h1 class="truncate text-xl font-semibold tracking-tight">{{ patient.name }}</h1>
      <p class="label truncate">
        {{ patient.occupation }}, {{ patient.age }} · {{ patient.setting }}
      </p>
    </PatientStage>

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

    <div class="mt-6 border-t border-hairline pt-6 max-lg:hidden">
      <VitalsChart :readings="readings" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { avatarCue } from '~engine/domain/avatar'
import type { AvatarBody, AvatarMood } from '~engine/schemas/avatar'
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
}>()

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
