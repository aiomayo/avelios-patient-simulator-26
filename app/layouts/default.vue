<template>
  <div class="relative min-h-dvh">
    <ShaderBackdrop :mood="interview.mood" />
    <header
      v-if="route.path !== '/'"
      class="pointer-events-none fixed inset-x-0 top-0 z-30 flex px-5 py-5 sm:px-8"
    >
      <NuxtLink
        to="/"
        class="focus-ring pointer-events-auto -ml-2 flex h-10 items-center gap-1 rounded-full pr-3 pl-2 text-sm font-medium text-muted hover:text-highlighted"
      >
        <UIcon name="i-lucide-chevron-left" class="size-4" />
        All patients
      </NuxtLink>
    </header>
    <main>
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
const interview = useInterviewStore()
const route = useRoute()
</script>
