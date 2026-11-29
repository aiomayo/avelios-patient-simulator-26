import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { PATIENT_VOICES, PERSONA_GENERATION } from '~engine/config/personaDraft'
import { blankCase } from '~engine/domain/persona'
import {
  applyPersonaEdit,
  buildPersonaCreatePrompt,
  buildPersonaEditPrompt,
  buildPersonaPlanPrompt,
  checklistWithIds,
  isStockAvatar,
  newPersonas,
  planBriefs,
  sketch,
  stockAvatar,
  toPatientCase,
  voiceFor,
} from '~engine/domain/personaDraft'
import { PatientCaseSchema, type PatientCase } from '~engine/schemas/case'
import { INSTRUMENT_IDS } from '~engine/schemas/instrument'
import {
  GeneratedPersonaSchema,
  type GeneratedPersona,
  PersonaDraftSchema,
  PersonaEditRequestSchema,
} from '~engine/schemas/personaDraft'

function generated(overrides: Partial<GeneratedPersona> = {}): GeneratedPersona {
  const vital = { value: '80', indicated: true, rationale: 'It matters.' }
  return {
    name: 'Anna Schmidt',
    age: 34,
    sex: 'female',
    occupation: 'Teacher',
    setting: 'GP surgery',
    difficulty: 'intermediate',
    minutes: 8,
    mood: 'sad',
    complaint: 'Cough',
    quote: 'I cannot stop coughing.',
    triageNote: 'Cough for two weeks.',
    vitals: { pulse: vital, bp: { ...vital, value: '120/80' }, spo2: vital, temp: vital },
    greeting: 'Hello.',
    manner: 'You are quiet.',
    facts: [
      { text: 'You have coughed for two weeks.', transparency: 0.5 },
      { text: '  ', transparency: 0.5 },
    ],
    concern: 'You fear it is cancer.',
    diagnosis: 'Community-acquired pneumonia',
    differentials: ['Bronchitis'],
    teachingPoint: 'Ask about fever.',
    medications: [{ id: 'amoxicillin', role: 'indicated', rationale: 'First-line for pneumonia.' }],
    voice: 'af_sky',
    vocabulary: ['pneumonia'],
    checklist: [
      { category: 'rapport', label: 'Introduces themselves and their role' },
      { category: 'complaint', label: 'Duration of the cough' },
      { category: 'complaint', label: 'Duration of the cough' },
    ],
    ...overrides,
  }
}

function fromDraft(
  draft: PatientCase,
  overrides: Partial<GeneratedPersona> = {},
): GeneratedPersona {
  return {
    ...sketch(draft),
    age: draft.age,
    minutes: draft.minutes,
    voice: voiceFor(draft.voice, draft.sex) as GeneratedPersona['voice'],
    ...overrides,
  }
}

function seeded(): PatientCase {
  const first = PATIENT_CASES[0]
  if (!first) throw new Error('No seeded case')
  return JSON.parse(JSON.stringify(first)) as PatientCase
}

describe('GeneratedPersonaSchema', () => {
  it('has a vital for every instrument', () => {
    expect(Object.keys(GeneratedPersonaSchema.shape.vitals.shape)).toEqual([...INSTRUMENT_IDS])
  })

  it('accepts the sketch of a seeded case once the voice is a known one', () => {
    for (const patient of PATIENT_CASES) {
      const result = GeneratedPersonaSchema.safeParse(sketch(patient))
      expect(result.success, patient.id).toBe(true)
    }
  })
})

describe('toPatientCase', () => {
  it('builds a case that passes the schema', () => {
    const patient = toPatientCase(generated(), {
      id: 'anna',
      avatar: { model: 'sara.glb', rig: 'mpfb', mood: 'neutral' },
    })
    expect(PatientCaseSchema.safeParse(patient).success).toBe(true)
    expect(patient.avatar).toEqual({ model: 'sara.glb', rig: 'mpfb', mood: 'sad' })
    expect(patient.facts).toEqual([{ text: 'You have coughed for two weeks.', transparency: 0.5 }])
  })

  it('clamps a generated transparency into the unit range', () => {
    const patient = toPatientCase(
      generated({ facts: [{ text: 'You have coughed for two weeks.', transparency: 1.3 }] }),
      { id: 'anna', avatar: { model: 'sara.glb', rig: 'mpfb', mood: 'neutral' } },
    )
    expect(patient.facts).toEqual([{ text: 'You have coughed for two weeks.', transparency: 1 }])
  })

  it('fills vitals in instrument order with the template labels and units', () => {
    const patient = toPatientCase(generated(), {
      id: 'anna',
      avatar: { model: 'sara.glb', rig: 'mpfb', mood: 'neutral' },
    })
    expect(patient.vitals.map((vital) => vital.instrument)).toEqual([...INSTRUMENT_IDS])
    expect(patient.vitals[1]).toMatchObject({ label: 'BP', unit: 'mmHg', value: '120/80' })
  })

  it('gives checklist items short unique ids', () => {
    const patient = toPatientCase(generated(), {
      id: 'anna',
      avatar: { model: 'sara.glb', rig: 'mpfb', mood: 'neutral' },
    })
    expect(patient.checklist.map((item) => item.id)).toEqual([
      'introduces-themselves-and',
      'duration-of-the',
      'duration-of-the-2',
    ])
  })

  it('swaps a voice that does not fit the sex', () => {
    const patient = toPatientCase(generated({ sex: 'male', voice: 'af_sky' }), {
      id: 'x',
      avatar: { model: 'avatarsdk.glb', rig: 'avatarsdk', mood: 'neutral' },
    })
    expect(PATIENT_VOICES.male).toContain(patient.voice)
  })
})

describe('voiceFor', () => {
  it('keeps a voice of the right sex and replaces others', () => {
    expect(voiceFor('bm_george', 'male')).toBe('bm_george')
    expect(voiceFor('bm_george', 'female')).toBe(PATIENT_VOICES.female[0])
    expect(voiceFor('custom', 'male')).toBe(PATIENT_VOICES.male[0])
  })
})

describe('stockAvatar', () => {
  it('rotates through the stock models for a sex', () => {
    expect(stockAvatar('female', 0).model).toBe('sara.glb')
    expect(stockAvatar('female', 1).model).toBe('gertrud.glb')
    expect(stockAvatar('female', 2).model).toBe('sara.glb')
    expect(stockAvatar('male', 4)).toEqual({ model: 'steffan.glb', rig: 'mpfb' })
  })

  it('tells stock models from uploaded ones', () => {
    expect(isStockAvatar('juergen.glb')).toBe(true)
    expect(isStockAvatar('avaturn.glb')).toBe(false)
    expect(isStockAvatar('anna-1234.glb')).toBe(false)
  })
})

describe('checklistWithIds', () => {
  it('keeps the id of an unchanged item', () => {
    const items = checklistWithIds(
      [
        { category: 'rapport', label: 'Starts with an open question' },
        { category: 'background', label: 'Asks about travel' },
      ],
      [{ id: 'open', category: 'rapport', label: 'Starts with an open question' }],
    )
    expect(items.map((item) => item.id)).toEqual(['open', 'asks-about-travel'])
  })
})

describe('applyPersonaEdit', () => {
  it('only keeps interview visibility on background items retained by the edit', () => {
    const draft = seeded()
    draft.checklist = draft.checklist.map((item) =>
      item.id === 'meds' ? { ...item, showInInterview: true } : item,
    )

    const { next } = applyPersonaEdit(draft, {
      changed: ['checklist'],
      persona: fromDraft(draft, {
        checklist: [
          { category: 'background', label: 'Asks about travel' },
          { category: 'background', label: 'Medication and allergies' },
        ],
      }),
      note: 'Updated the checklist',
    })

    expect(next.checklist.filter((item) => item.showInInterview).map(({ id }) => id)).toEqual([
      'meds',
    ])
  })

  it('changes only the listed fields and never the id or model', () => {
    const draft = seeded()
    const { next, changed } = applyPersonaEdit(draft, {
      changed: ['manner'],
      persona: fromDraft(draft, { age: 79, manner: 'You are rude.', name: 'Someone Else' }),
      note: 'Made her rude.',
    })
    expect(changed).toEqual(['manner'])
    expect(next.manner).toBe('You are rude.')
    expect(next.name).toBe(draft.name)
    expect(next.age).toBe(draft.age)
    expect(next.id).toBe(draft.id)
    expect(next.avatar.model).toBe(draft.avatar.model)
  })

  it('does not touch the draft it was given', () => {
    const draft = seeded()
    const before = JSON.stringify(draft)
    applyPersonaEdit(draft, {
      changed: ['mood', 'facts'],
      persona: fromDraft(draft, { facts: [{ text: 'New.', transparency: 0.5 }] }),
      note: '',
    })
    expect(JSON.stringify(draft)).toBe(before)
  })

  it('moves mood into the avatar', () => {
    const draft = seeded()
    const { next } = applyPersonaEdit(draft, {
      changed: ['mood'],
      persona: fromDraft(draft, { mood: 'happy' }),
      note: '',
    })
    expect(next.avatar).toEqual({ ...draft.avatar, mood: 'happy' })
  })

  it('swaps a stock avatar and the voice when the sex changes', () => {
    const draft = seeded()
    const { next, changed } = applyPersonaEdit(draft, {
      changed: ['sex', 'name'],
      persona: fromDraft(draft, { sex: 'male', name: 'Gerd' }),
      note: '',
    })
    expect(next.sex).toBe('male')
    expect(next.avatar.model).toBe('avatarsdk.glb')
    expect(next.avatar.rig).toBe('avatarsdk')
    expect(PATIENT_VOICES.male).toContain(next.voice)
    expect(changed).toContain('voice')
  })

  it('keeps an uploaded avatar when the sex changes', () => {
    const draft = {
      ...seeded(),
      avatar: { model: 'own-1.glb', rig: 'avaturn' as const, mood: 'sad' as const },
    }
    const { next } = applyPersonaEdit(draft, {
      changed: ['sex'],
      persona: fromDraft(draft, { sex: 'male' }),
      note: '',
    })
    expect(next.avatar.model).toBe('own-1.glb')
  })

  it('gives a blank file a stock avatar so it can be saved', () => {
    const draft = blankCase()
    const { next } = applyPersonaEdit(draft, {
      changed: ['name', 'sex'],
      persona: generated({ sex: 'male', name: 'Tom Hill' }),
      note: '',
    })
    expect(next.avatar.model).toBe('avatarsdk.glb')
    expect(next.name).toBe('Tom Hill')
  })

  it('fills a blank file completely when every field is listed', () => {
    const draft = blankCase()
    const { next } = applyPersonaEdit(draft, {
      changed: [
        'name',
        'age',
        'sex',
        'occupation',
        'setting',
        'difficulty',
        'minutes',
        'mood',
        'complaint',
        'quote',
        'triageNote',
        'vitals',
        'greeting',
        'manner',
        'facts',
        'concern',
        'diagnosis',
        'differentials',
        'teachingPoint',
        'voice',
        'vocabulary',
        'checklist',
      ],
      persona: generated(),
      note: '',
    })
    expect(PatientCaseSchema.safeParse({ ...next, id: 'anna' }).success).toBe(true)
  })
})

describe('newPersonas', () => {
  it('gives unique ids and alternates stock avatars', () => {
    const personas = newPersonas(
      [generated(), generated(), generated({ name: 'Max Weber', sex: 'male' })],
      ['anna-schmidt'],
    )
    expect(personas.map((persona) => persona.id)).toEqual([
      'anna-schmidt-2',
      'anna-schmidt-3',
      'max-weber',
    ])
    expect(personas.map((persona) => persona.avatar.model)).toEqual([
      'sara.glb',
      'gertrud.glb',
      'avatarsdk.glb',
    ])
    for (const persona of personas) expect(PatientCaseSchema.safeParse(persona).success).toBe(true)
  })
})

describe('planBriefs', () => {
  it('trims, drops blanks and caps the count', () => {
    const briefs = Array.from({ length: 10 }, (_, index) => ` brief ${index} `)
    expect(planBriefs(['', ...briefs], 'x')).toHaveLength(PERSONA_GENERATION.maxPersonas)
    expect(planBriefs([' a ', ' ', 'b'], 'x')).toEqual(['a', 'b'])
  })

  it('falls back to the request when the plan is empty', () => {
    expect(planBriefs([' '], ' one asthma patient ')).toEqual(['one asthma patient'])
  })
})

describe('PersonaEditRequestSchema', () => {
  it('accepts an unfinished draft with empty numbers', () => {
    const draft = { ...blankCase(), age: null, minutes: null }
    expect(PersonaEditRequestSchema.safeParse({ instruction: ' fill it ', draft }).success).toBe(
      true,
    )
  })

  it('rejects an empty instruction', () => {
    expect(
      PersonaEditRequestSchema.safeParse({ instruction: '   ', draft: blankCase() }).success,
    ).toBe(false)
  })

  it('accepts every seeded case as a draft', () => {
    for (const patient of PATIENT_CASES) {
      expect(PersonaDraftSchema.safeParse(patient).success, patient.id).toBe(true)
    }
  })
})

describe('prompts', () => {
  it('plan prompt carries the request, the cap and the existing files', () => {
    const prompt = buildPersonaPlanPrompt('three cardiology cases', [seeded()])
    expect(prompt.user).toContain('three cardiology cases')
    expect(prompt.user).toContain('Gertrud Müller')
    expect(prompt.system).toContain(`at most ${PERSONA_GENERATION.maxPersonas}`)
  })

  it('create prompt carries the brief, the siblings and the example', () => {
    const prompt = buildPersonaCreatePrompt('a', ['a', 'b'], [])
    expect(prompt.user).toContain('<brief>\na\n</brief>')
    expect(prompt.user).toContain('- b')
    expect(prompt.user).not.toContain('- a')
    expect(prompt.system).toContain('<example>')
    expect(prompt.system).toContain('Gertrud Müller')
  })

  it('edit prompt carries the current file and the request', () => {
    const draft = { ...seeded(), manner: 'You whisper.' }
    const prompt = buildPersonaEditPrompt(draft, 'make her louder')
    expect(prompt.user).toContain('You whisper.')
    expect(prompt.user).toContain('make her louder')
    expect(prompt.user).not.toContain(draft.avatar.model)
  })
})
