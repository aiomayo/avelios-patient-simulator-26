import type { PatientCase } from '~engine/schemas/case'
import type { GeneratedPersonas, PersonaDraft, PersonaEdit } from '~engine/schemas/personaDraft'

export const usePersonasStore = defineStore('personas', () => {
  const personas = ref<PatientCase[]>([])
  const loaded = ref(false)
  const failed = ref(false)

  async function load() {
    if (loaded.value) return
    try {
      personas.value = await $fetch<PatientCase[]>('/api/personas')
      loaded.value = true
      failed.value = false
    } catch {
      failed.value = true
    }
  }

  async function save(next: PatientCase) {
    await $fetch(`/api/personas/${encodeURIComponent(next.id)}`, { method: 'PUT', body: next })
    const index = personas.value.findIndex((persona) => persona.id === next.id)
    if (index === -1) personas.value = [...personas.value, next]
    else personas.value = personas.value.map((persona, at) => (at === index ? next : persona))
  }

  async function remove(id: string) {
    await $fetch(`/api/personas/${encodeURIComponent(id)}`, { method: 'DELETE' })
    personas.value = personas.value.filter((persona) => persona.id !== id)
  }

  function generate(instruction: string) {
    return $fetch<GeneratedPersonas>('/api/personas/generate', {
      method: 'POST',
      body: { instruction },
    })
  }

  function edit(instruction: string, draft: PersonaDraft) {
    return $fetch<PersonaEdit>('/api/personas/edit', {
      method: 'POST',
      body: { instruction, draft },
    })
  }

  return { personas, loaded, failed, load, save, remove, generate, edit }
})
