<template>
  <div class="mx-auto max-w-5xl px-5 pt-32 pb-16 sm:px-8 sm:pt-40">
    <HomeIntro v-if="!introFinished" @finish="introFinished = true" />

    <nav class="fixed top-5 right-5 z-30 flex items-center gap-2 sm:right-8" aria-label="Records">
      <NuxtLink to="/history" class="button-ink focus-ring h-10 px-4">
        <UIcon name="i-lucide-history" class="size-4" />
        History
      </NuxtLink>
      <NuxtLink to="/personas" class="button-ink focus-ring h-10 px-4">
        <UIcon name="i-lucide-clipboard-list" class="size-4" />
        Patient files
      </NuxtLink>
    </nav>
    <h1 class="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl">
      Choose a patient
    </h1>
    <p class="mt-5 max-w-xl text-lg leading-relaxed text-muted">
      The consultation starts by voice as soon as you pick one.
    </p>

    <div v-if="cases?.length" class="mt-10 max-w-3xl">
      <ul class="space-y-1">
        <li v-for="patient in cases" :key="patient.id">
          <CaseRow :patient="patient" />
        </li>
      </ul>
    </div>
    <div v-else class="mt-10 border-t border-hairline pt-6">
      <p class="font-medium">The patient list could not be loaded.</p>
      <p class="label mt-1">{{ error?.statusMessage ?? 'Check the dev server.' }}</p>
      <button
        type="button"
        class="focus-ring mt-4 text-sm font-medium underline underline-offset-4"
        @click="refresh()"
      >
        Try again
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { APP_NAME } from '~shared/constants'

const introFinished = useState('home-intro-finished', () => false)
const { data: cases, error, refresh } = await useFetch('/api/cases')

useHead({ title: APP_NAME })
</script>
