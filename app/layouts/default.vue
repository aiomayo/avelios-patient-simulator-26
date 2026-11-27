<template>
  <div class="min-h-screen flex flex-col">
    <header class="border-b border-default px-6 py-4">
      <span class="font-semibold">{{ APP_NAME }}</span>
    </header>
    <main class="flex-1 px-6 py-10">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { APP_NAME } from '~shared/constants'
</script>
