<template>
  <UTooltip v-if="credit && medication.image" :text="creditText">
    <a
      class="thumb focus-ring"
      :class="{ round }"
      :data-size="size"
      :href="medication.image.source"
      target="_blank"
      rel="noopener"
      :aria-label="`${medication.name} photo: ${creditText}`"
    >
      <img :src="url!" alt="" loading="lazy" decoding="async" />
    </a>
  </UTooltip>
  <span v-else class="thumb" :class="{ round }" :data-size="size" aria-hidden="true">
    <img v-if="url" :src="url" alt="" loading="lazy" decoding="async" />
    <UIcon v-else :name="MEDICATION_FORM_ICONS[medication.form]" class="thumb-icon" />
  </span>
</template>

<script setup lang="ts">
import { medicationImageUrl } from '~engine/domain/medication'
import type { Medication } from '~engine/schemas/medication'

const props = withDefaults(
  defineProps<{
    medication: Pick<Medication, 'name' | 'form' | 'image'>
    size?: 'sm' | 'md' | 'lg'
    credit?: boolean
    round?: boolean
  }>(),
  { size: 'md' },
)

const url = computed(() => medicationImageUrl(props.medication.image))

const creditText = computed(() => {
  const image = props.medication.image
  return image ? `Photo: ${image.author}, ${image.license}, Wikimedia Commons` : ''
})
</script>

<style scoped>
.thumb {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--thumb);
  height: var(--thumb);
  overflow: hidden;
  border-radius: 0.5rem;
  background: #fff;
  box-shadow: 0 0 0 1px var(--paper-rule);
  color: var(--paper-print);
}

.thumb.round {
  border-radius: 9999px;
}

.thumb[data-size='sm'] {
  --thumb: 1.75rem;
}

.thumb[data-size='md'] {
  --thumb: 2.5rem;
}

.thumb[data-size='lg'] {
  --thumb: 3rem;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb-icon {
  width: 45%;
  height: 45%;
}
</style>
