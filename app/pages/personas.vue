<template>
  <div class="personas">
    <h1 class="sr-only">Patient files</h1>
    <p class="sr-only" role="status">{{ announcement }}</p>
    <ClipboardBoard>
      <template #tabs>
        <ClipboardTabs
          :model-value="selected"
          :items="tabs"
          label="Patient files"
          add-label="Add"
          @update:model-value="select"
          @add="add"
        />
      </template>

      <ClipboardSheet
        v-if="draft"
        :sheet-key="aliases[selected] ?? selected"
        :title="draft.name.trim() || 'New patient'"
        :motion="motion"
      >
        <form :id="formId" ref="form" class="file" novalidate @submit.prevent="save">
          <section
            v-for="part in SECTIONS"
            :key="part.id"
            :aria-labelledby="`${formId}-${part.id}`"
          >
            <h3 :id="`${formId}-${part.id}`" class="file-section">{{ part.title }}</h3>
            <component :is="part.component" v-model="draft" :issues="shownIssues" />
          </section>
        </form>
        <PersonaActions
          v-model:confirming="confirming"
          :form="formId"
          :name="draft.name.trim()"
          :dirty="dirty"
          :fresh="fresh"
          :busy="saving"
          @revert="revert"
          @discard="discard"
        />
      </ClipboardSheet>

      <ClipboardSheet
        v-else
        sheet-key="empty"
        :title="store.failed ? 'Files unavailable' : 'No patient files'"
        :motion="motion"
      >
        <div class="empty">
          <p v-if="store.failed">The patient files could not be loaded.</p>
          <p v-else>Add a patient to start the first file.</p>
          <button
            type="button"
            class="button-ink focus-ring h-11 px-5"
            @click="store.failed ? reload() : add()"
          >
            {{ store.failed ? 'Try again' : 'Add a patient' }}
          </button>
        </div>
      </ClipboardSheet>
    </ClipboardBoard>
  </div>
</template>

<script setup lang="ts">
import { blankCase, caseIdFromName, caseIssues, tidyCase } from '~engine/domain/persona'
import type { PatientCase } from '~engine/schemas/case'
import { APP_NAME } from '~shared/constants'
import type { SheetMotion } from '~/components/clipboard/Sheet.vue'
import type { ClipboardTab } from '~/components/clipboard/Tabs.vue'
import {
  PersonaSectionAdmission,
  PersonaSectionChecklist,
  PersonaSectionClinical,
  PersonaSectionHistory,
} from '#components'

const SECTIONS = [
  { id: 'admission', title: 'Admission', component: PersonaSectionAdmission },
  { id: 'history', title: 'History', component: PersonaSectionHistory },
  { id: 'clinical', title: 'Clinical', component: PersonaSectionClinical },
  { id: 'checklist', title: 'Checklist', component: PersonaSectionChecklist },
]

const INVALID_SELECTOR =
  '[aria-invalid="true"], [data-invalid] textarea, [data-invalid] .paper-action'

const store = usePersonasStore()

await callOnce('personas', () => store.load())

const drafts = ref<Record<string, PatientCase>>({})
const freshKeys = ref<string[]>([])
const aliases = ref<Record<string, string>>({})
const attempted = ref<string[]>([])
const selected = ref('')
const motion = ref<SheetMotion>('slide-left')
const confirming = ref(false)
const saving = ref(false)
const announcement = ref('')
const formId = useId()
const form = useTemplateRef<HTMLFormElement>('form')
let added = 0

const keys = computed(() => [...store.personas.map((persona) => persona.id), ...freshKeys.value])

const fresh = computed(() => freshKeys.value.includes(selected.value))

const draft = computed<PatientCase | undefined>({
  get: () => drafts.value[selected.value],
  set: (next) => {
    if (next) drafts.value[selected.value] = next
  },
})

function saved(key: string): PatientCase | undefined {
  return store.personas.find((persona) => persona.id === key)
}

function changed(key: string): boolean {
  if (freshKeys.value.includes(key)) return true
  const open = drafts.value[key]
  const original = saved(key)
  return Boolean(open && original && !sameCase(open, original))
}

const dirty = computed(() => changed(selected.value))

const tabs = computed<ClipboardTab[]>(() =>
  keys.value.map((key) => {
    const name = (drafts.value[key] ?? saved(key))?.name.trim()
    return {
      id: key,
      label: name ? (name.split(/\s+/).at(-1) ?? name) : 'New patient',
      marked: changed(key),
    }
  }),
)

const candidate = computed(() => {
  if (!draft.value) return undefined
  const taken = store.personas.map((persona) => persona.id)
  const id = fresh.value ? caseIdFromName(draft.value.name, taken) : draft.value.id
  return tidyCase({ ...draft.value, id })
})

const issues = computed(() => (candidate.value ? caseIssues(candidate.value) : []))

const shownIssues = computed(() => (attempted.value.includes(selected.value) ? issues.value : []))

function show(key: string, how: SheetMotion) {
  const original = saved(key)
  if (!drafts.value[key] && original) drafts.value[key] = copyCase(original)
  motion.value = how
  confirming.value = false
  selected.value = drafts.value[key] ? key : ''
}

function select(key: string) {
  if (key === selected.value) return
  const forward = keys.value.indexOf(key) > keys.value.indexOf(selected.value)
  show(key, forward ? 'slide-left' : 'slide-right')
}

function step(by: number) {
  const count = keys.value.length
  if (count < 2) return
  const next = keys.value[(keys.value.indexOf(selected.value) + by + count) % count]
  if (next) show(next, by > 0 ? 'slide-left' : 'slide-right')
}

function focusInvalid() {
  const target = form.value?.querySelector<HTMLElement>(INVALID_SELECTOR)
  target?.focus()
}

function add() {
  added += 1
  const key = `new-${added}`
  drafts.value[key] = blankCase()
  freshKeys.value = [...freshKeys.value, key]
  show(key, 'slide-left')
}

function forget(key: string) {
  const index = keys.value.indexOf(key)
  freshKeys.value = freshKeys.value.filter((other) => other !== key)
  attempted.value = attempted.value.filter((other) => other !== key)
  drafts.value = Object.fromEntries(Object.entries(drafts.value).filter(([other]) => other !== key))
  return index
}

function leave(key: string, index: number) {
  const remaining = keys.value.filter((other) => other !== key)
  const next = remaining[Math.min(index, remaining.length - 1)]
  if (next) show(next, 'tear')
  else {
    motion.value = 'tear'
    confirming.value = false
    selected.value = ''
  }
}

function say(message: string) {
  announcement.value = ''
  nextTick(() => {
    announcement.value = message
  })
}

function revert() {
  const key = selected.value
  const original = saved(key)
  if (!original) return
  attempted.value = attempted.value.filter((other) => other !== key)
  drafts.value[key] = copyCase(original)
  say('Changes reverted')
}

async function discard() {
  const key = selected.value
  if (!fresh.value) {
    try {
      await store.remove(key)
    } catch {
      say('Not discarded. The server could not delete the file.')
      return
    }
  }
  leave(key, forget(key))
  say('File discarded')
}

async function save() {
  const key = selected.value
  const next = candidate.value
  if (!next || !dirty.value || saving.value) return
  if (issues.value.length > 0) {
    if (!attempted.value.includes(key)) attempted.value = [...attempted.value, key]
    const count = issues.value.length
    say(`Not saved. ${count} ${count === 1 ? 'entry needs' : 'entries need'} attention.`)
    await nextTick()
    focusInvalid()
    return
  }
  saving.value = true
  try {
    await store.save(next)
  } catch {
    say('Not saved. The server could not store the file.')
    return
  } finally {
    saving.value = false
  }
  if (fresh.value) {
    forget(key)
    aliases.value[next.id] = key
    selected.value = next.id
  }
  attempted.value = attempted.value.filter((other) => other !== key)
  drafts.value[next.id] = copyCase(next)
  confirming.value = false
  say(`${next.name} saved`)
}

async function reload() {
  await store.load()
  const first = keys.value[0]
  if (first) show(first, 'slide-left')
}

const first = keys.value[0]
if (first) show(first, 'slide-left')

onMounted(() => {
  const current = draft.value?.avatar.model
  const models = store.personas.map((persona) => persona.avatar.model).filter(Boolean)
  warmPortraits(current ? [current, ...models] : models).catch(() => undefined)
})

defineShortcuts({
  arrowleft: () => step(-1),
  arrowright: () => step(1),
})

useHead({ title: `Patient files · ${APP_NAME}` })
</script>

<style scoped>
.personas {
  min-height: 100dvh;
  padding: 4.75rem 1rem 2rem;
  overflow: clip;
}

.file {
  display: grid;
  gap: 2.5rem;
}

.file-section {
  margin-bottom: 1.25rem;
  color: var(--paper-ink);
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1.25rem;
  color: var(--paper-ink);
}

@media (min-width: 64rem) {
  .personas {
    padding-top: 7rem;
  }
}
</style>
