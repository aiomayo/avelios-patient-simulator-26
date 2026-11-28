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
        >
          <template #add>
            <PersonaMagic
              label="Write new patient files with AI"
              action="Write files"
              placeholder="Describe the patients you need, for example three cardiology cases for beginners"
              :examples="ADD_EXAMPLES"
              :run="magicAdd"
            />
          </template>
          <template v-if="unsavedFresh.length > 1" #after>
            <button
              type="button"
              class="save-all focus-ring"
              :aria-disabled="saving"
              @click="saveAll"
            >
              <UIcon name="i-lucide-save-all" class="size-4 shrink-0" />
              <span>Save {{ unsavedFresh.length }} new files</span>
            </button>
          </template>
        </ClipboardTabs>
      </template>

      <ClipboardSheet
        v-if="draft"
        :sheet-key="aliases[selected] ?? selected"
        :title="draft.name.trim() || 'New patient'"
        :motion="motion"
      >
        <template #aside>
          <span class="sheet-magic">
            <PersonaMagic
              label="Edit this file with AI"
              action="Edit file"
              align="end"
              placeholder="Say what to change, for example make him a smoker who plays it down"
              :examples="EDIT_EXAMPLES"
              :run="magicEdit"
            />
          </span>
        </template>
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
import { applyPersonaEdit } from '~engine/domain/personaDraft'
import type { PatientCase } from '~engine/schemas/case'
import type { GeneratedPersonas, PersonaEdit } from '~engine/schemas/personaDraft'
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

const EDIT_EXAMPLES = [
  'Fill in every empty field',
  'Make the history harder to get',
  'Rewrite the checklist for this case',
  'Change the diagnosis to pneumonia',
]

const ADD_EXAMPLES = [
  'One patient with chest pain for beginners',
  'Three cardiology cases of rising difficulty',
  'A teenager with asthma who hides that they smoke',
]

const INVALID_SELECTOR =
  '[aria-invalid="true"], [data-invalid] textarea, [data-invalid] .paper-action'

const store = usePersonasStore()
const toast = useToast()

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

function candidateFor(key: string): PatientCase | undefined {
  const open = drafts.value[key]
  if (!open) return undefined
  const taken = store.personas.map((persona) => persona.id)
  const id = freshKeys.value.includes(key) ? caseIdFromName(open.name, taken) : open.id
  return tidyCase({ ...open, id })
}

const candidate = computed(() => candidateFor(selected.value))

const issues = computed(() => (candidate.value ? caseIssues(candidate.value) : []))

const unsavedFresh = computed(() => freshKeys.value.filter((key) => drafts.value[key]))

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

type SaveResult =
  | { status: 'saved'; name: string }
  | { status: 'invalid'; count: number }
  | { status: 'failed' }

function markAttempted(key: string) {
  if (!attempted.value.includes(key)) attempted.value = [...attempted.value, key]
}

async function saveKey(key: string): Promise<SaveResult> {
  const next = candidateFor(key)
  if (!next) return { status: 'failed' }
  const problems = caseIssues(next)
  if (problems.length > 0) {
    markAttempted(key)
    return { status: 'invalid', count: problems.length }
  }
  try {
    await store.save(next)
  } catch {
    return { status: 'failed' }
  }
  if (freshKeys.value.includes(key)) {
    forget(key)
    aliases.value[next.id] = key
    if (selected.value === key) selected.value = next.id
  }
  attempted.value = attempted.value.filter((other) => other !== key)
  drafts.value[next.id] = copyCase(next)
  return { status: 'saved', name: next.name }
}

async function save() {
  if (!candidate.value || !dirty.value || saving.value) return
  saving.value = true
  let result: SaveResult
  try {
    result = await saveKey(selected.value)
  } finally {
    saving.value = false
  }
  if (result.status === 'invalid') {
    const count = result.count
    say(`Not saved. ${count} ${count === 1 ? 'entry needs' : 'entries need'} attention.`)
    await nextTick()
    focusInvalid()
    return
  }
  if (result.status === 'failed') {
    say('Not saved. The server could not store the file.')
    return
  }
  confirming.value = false
  say(`${result.name} saved`)
}

async function saveAll() {
  if (saving.value) return
  saving.value = true
  const pending: string[] = []
  let stored = 0
  let failed = 0
  try {
    for (const key of [...unsavedFresh.value]) {
      const result = await saveKey(key)
      if (result.status === 'saved') stored += 1
      else if (result.status === 'invalid') pending.push(key)
      else failed += 1
    }
  } finally {
    saving.value = false
  }
  const parts = [`${stored} ${stored === 1 ? 'file' : 'files'} saved`]
  if (pending.length > 0)
    parts.push(`${pending.length} ${pending.length === 1 ? 'needs' : 'need'} attention`)
  if (failed > 0) parts.push(`${failed} could not be stored`)
  say(`${parts.join(', ')}.`)
  confirming.value = false
  const first = pending[0]
  if (!first) return
  if (first !== selected.value) select(first)
  await nextTick()
  focusInvalid()
}

async function magicEdit(instruction: string): Promise<string | undefined> {
  const key = selected.value
  const current = drafts.value[key]
  if (!current) return undefined
  let edit: PersonaEdit
  try {
    edit = await store.edit(instruction, current)
  } catch (error) {
    return requestFailure(error, 'The file could not be edited. Try again.')
  }
  const latest = drafts.value[key]
  if (!latest) return undefined
  const { next, changed } = applyPersonaEdit(latest, edit)
  if (changed.length === 0) return edit.note || 'Nothing was changed. Try a more specific request.'
  drafts.value[key] = next
  toast.add({
    title: `${next.name.trim() || 'New patient'} edited`,
    description: edit.note || undefined,
    icon: 'i-lucide-sparkles',
  })
  return undefined
}

async function magicAdd(instruction: string): Promise<string | undefined> {
  let result: GeneratedPersonas
  try {
    result = await store.generate(instruction)
  } catch (error) {
    return requestFailure(error, 'The patient files could not be written. Try again.')
  }
  const created = result.personas.map((persona) => {
    added += 1
    const key = `new-${added}`
    drafts.value[key] = persona
    return key
  })
  freshKeys.value = [...freshKeys.value, ...created]
  const firstKey = created[0]
  if (firstKey) show(firstKey, 'slide-left')
  const count = created.length
  toast.add({
    title: `${count} patient ${count === 1 ? 'file' : 'files'} written`,
    description:
      result.failed > 0
        ? `${result.failed} could not be written. Check the new files before saving.`
        : 'Check the new files before saving.',
    icon: 'i-lucide-sparkles',
  })
  warmPortraits(result.personas.map((persona) => persona.avatar.model)).catch(() => undefined)
  return undefined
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

.sheet-magic {
  --magic-ink: var(--paper-print);
  --magic-ink-strong: var(--paper-ink);
  --magic-wash: var(--paper-shade);

  display: contents;
}

.save-all {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.5rem;
  height: 2.5rem;
  padding-inline: 0.875rem;
  border-radius: 9999px;
  color: var(--ui-text-highlighted);
  font-size: 0.875rem;
  font-weight: 500;
  box-shadow: inset 0 0 0 1px var(--glass-stroke);
}

.save-all[aria-disabled='true'] {
  opacity: 0.5;
  cursor: default;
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
