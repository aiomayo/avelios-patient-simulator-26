<template>
  <NuxtLink
    :to="`/interview/${patient.id}`"
    class="focus-ring grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 -mx-4 rounded-2xl px-4 py-4 -outline-offset-2 transition-colors duration-150 hover:bg-wash active:bg-wash md:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]"
  >
    <div class="flex items-center gap-4">
      <PatientAvatar :name="patient.name" :avatar="patient.avatar" />
      <div class="min-w-0">
        <p class="truncate font-semibold tracking-tight">{{ patient.name }}</p>
        <p class="label truncate">{{ patient.occupation }}, {{ patient.age }}</p>
      </div>
    </div>
    <div
      class="label max-md:order-last max-md:col-span-full max-md:flex max-md:justify-between md:contents"
    >
      <p class="truncate">{{ patient.setting }}</p>
      <p class="flex items-center gap-2.5">
        <span class="flex gap-0.5" aria-hidden="true">
          <UIcon
            v-for="step in 3"
            :key="step"
            name="i-ph-flame-fill"
            class="size-4.5"
            :class="step <= LEVELS[patient.difficulty] ? 'text-default' : 'opacity-20'"
          />
        </span>
        <span class="capitalize">{{ patient.difficulty }}</span>
      </p>
    </div>
    <UIcon name="i-lucide-chevron-right" class="size-4 text-muted" />
  </NuxtLink>
</template>

<script setup lang="ts">
import type { CaseSummary } from '~engine/schemas/case'

const LEVELS: Record<CaseSummary['difficulty'], number> = {
  foundation: 1,
  intermediate: 2,
  advanced: 3,
}

defineProps<{ patient: CaseSummary }>()
</script>
