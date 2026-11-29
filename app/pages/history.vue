<template>
  <div class="mx-auto max-w-5xl px-5 pt-32 pb-16 sm:px-8 sm:pt-40">
    <h1 class="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl">
      History
    </h1>
    <p class="mt-5 max-w-xl text-lg leading-relaxed text-muted">
      Every finished consultation, newest first. Open one to see its debrief again.
    </p>

    <div v-if="sessions?.length" class="mt-10 max-w-3xl">
      <ul class="space-y-1">
        <li v-for="session in sessions" :key="session.id">
          <SessionRow :session="session" />
        </li>
      </ul>
    </div>
    <div v-else-if="error" class="mt-10 border-t border-hairline pt-6">
      <p class="font-medium">The history could not be loaded.</p>
      <p class="label mt-1">{{ error.statusMessage ?? 'Check the dev server.' }}</p>
      <button
        type="button"
        class="focus-ring mt-4 text-sm font-medium underline underline-offset-4"
        @click="refresh()"
      >
        Try again
      </button>
    </div>
    <div v-else class="mt-10 border-t border-hairline pt-6">
      <p class="font-medium">No consultations yet.</p>
      <p class="label mt-1">Finish an interview and its debrief will be kept here.</p>
      <NuxtLink
        to="/"
        class="focus-ring mt-4 inline-block text-sm font-medium underline underline-offset-4"
      >
        Choose a patient
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { APP_NAME } from '~shared/constants'

const { data: sessions, error, refresh } = await useFetch('/api/sessions')

useHead({ title: `History · ${APP_NAME}` })
</script>
