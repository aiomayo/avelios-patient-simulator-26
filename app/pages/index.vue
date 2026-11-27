<template>
  <UContainer class="max-w-2xl">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">{{ APP_NAME }}</h1>
      </template>
      <p class="text-muted">Scaffold is running. Nothing to see here yet.</p>
    </UCard>
  </UContainer>
</template>

<script setup lang="ts">
import { APP_NAME } from '~shared/constants'

useHead({ title: APP_NAME })
</script>
