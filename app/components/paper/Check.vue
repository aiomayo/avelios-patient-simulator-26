<template>
  <label class="check">
    <input v-model="model" class="paper-mark" type="checkbox" :name="name" />
    {{ label }}
  </label>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ label: string; name?: string }>(), { name: undefined })

const model = defineModel<boolean>({ required: true })
</script>

<style scoped>
.check {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2rem;
  color: var(--paper-ink);
  font-size: 0.9375rem;
  line-height: 1.5rem;
  white-space: nowrap;
  cursor: pointer;
}

@media (pointer: coarse) {
  .check {
    min-height: 2.5rem;
  }
}
</style>
