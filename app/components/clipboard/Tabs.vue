<template>
  <nav :aria-label="label">
    <ul ref="list" class="tabs">
      <li v-for="item in items" :key="item.id">
        <button
          type="button"
          class="tab focus-ring"
          :class="{ current: item.id === model }"
          :aria-current="item.id === model ? 'true' : undefined"
          @click="model = item.id"
        >
          <span class="tab-label">{{ item.label }}</span>
          <span v-if="item.marked" class="tab-mark">
            <span class="sr-only">, unsaved changes</span>
          </span>
        </button>
      </li>
      <li v-if="addLabel" class="add-row">
        <button type="button" class="tab add focus-ring" @click="emit('add')">
          <UIcon name="i-lucide-plus" class="size-4 shrink-0" />
          <span class="tab-label">{{ addLabel }}</span>
        </button>
        <slot name="add" />
      </li>
      <li v-if="$slots.after">
        <slot name="after" />
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
export interface ClipboardTab {
  id: string
  label: string
  marked?: boolean
}

defineProps<{ items: ClipboardTab[]; label: string; addLabel?: string }>()

const emit = defineEmits<{ add: [] }>()

const model = defineModel<string>({ required: true })

const list = useTemplateRef<HTMLElement>('list')

async function reveal() {
  await nextTick()
  const current = list.value?.querySelector<HTMLElement>('[aria-current]')
  if (!list.value || !current) return
  const left = current.offsetLeft - (list.value.clientWidth - current.offsetWidth) / 2
  list.value.scrollTo({ left })
}

watch(model, reveal)
onMounted(reveal)
</script>

<style scoped>
.tabs {
  position: relative;
  display: flex;
  gap: 0.25rem;
  margin-inline: -0.25rem;
  padding: 0.25rem;
  overflow-x: auto;
  scrollbar-width: none;
}

.tab {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.5rem;
  max-width: 11rem;
  height: 2.5rem;
  padding-inline: 0.875rem;
  border-radius: 9999px;
  color: var(--ui-text-muted);
  font-size: 0.875rem;
  font-weight: 500;
  transition:
    background-color 0.2s var(--ease-glide),
    color 0.2s var(--ease-glide);
}

.tab:hover {
  color: var(--ui-text-highlighted);
}

.tab.current {
  background: var(--wash);
  box-shadow: inset 0 0 0 1px var(--glass-stroke);
  color: var(--ui-text-highlighted);
}

.tab-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.add-row {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.25rem;
}

.tab-mark {
  flex: none;
  width: 0.4375rem;
  height: 0.4375rem;
  border-radius: 9999px;
  background: var(--student);
}

@media (min-width: 64rem) {
  .tabs {
    flex-direction: column;
    overflow: visible;
  }

  .tab {
    justify-content: space-between;
    width: 100%;
    max-width: none;
  }

  .tab.add {
    flex: 1;
    justify-content: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tab {
    transition: none;
  }
}
</style>
