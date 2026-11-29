import { PATIENT_CASES, VITAL_TEMPLATES } from '../config/cases'
import {
  PATIENT_VOICES,
  PERSONA_GENERATION,
  STOCK_AVATARS,
  type StockAvatar,
} from '../config/personaDraft'
import { MEDICATIONS } from '../config/medications'
import { MAX_VOCABULARY_TERMS } from '../config/voice'
import type { Avatar } from '../schemas/avatar'
import type { ChecklistItem, PatientCase } from '../schemas/case'
import { INSTRUMENT_IDS } from '../schemas/instrument'
import type {
  EditableField,
  GeneratedPersona,
  PersonaDraft,
  PersonaEdit,
} from '../schemas/personaDraft'
import type { DebriefPrompt } from './debrief'
import { caseIdFromName, tidyCase, uniqueSlug } from './persona'

type Sex = PatientCase['sex']

export type PersonaSketch = Omit<GeneratedPersona, 'age' | 'minutes' | 'voice'> & {
  age: number | null
  minutes: number | null
  voice: string
}

export interface AppliedEdit {
  next: PatientCase
  changed: EditableField[]
}

const PERSONA_GUIDE = [
  'You write patient files for VIP, a training app in which medical students take a history by voice from a virtual patient. A language model plays the patient and follows the file as its script. Before the interview the student sees only the name, age, sex, occupation, setting, complaint, quote and triage note.',
  [
    'How to write a good file:',
    '- Use British English, plain words and short sentences.',
    '- Write manner, facts and concern to the patient as "you", the way an actor is briefed.',
    '- In manner, set how talkative and how friendly the patient is, how much pain shows, and whether they play their symptoms down or exaggerate them.',
    '- In facts, give one fact per line: symptoms with onset, character and timing, past illnesses, medication, allergies, family, smoking, alcohol, work and home life. Include details that matter for the diagnosis and a few that do not. Every fact has a transparency from 0 to 1: 1 may be shared proactively, values below 1 are never shared proactively, and 0 means the patient avoids the subject even when directly asked. Say when a held-back fact comes out.',
    '- The patient never names the diagnosis and does not use medical words a lay person would not know.',
    '- Keep the medicine right: the story, the vitals, the differentials and the teaching point must fit the diagnosis and each other.',
    `- In medications, pick only from this catalogue, by id: ${MEDICATIONS.map(({ id, name }) => `${id} (${name})`).join(', ')}. Mark the first-line medicines for this patient as indicated and the tempting but harmful ones as avoid, each with a one-sentence rationale.`,
    '- Give all four vitals. Mark a vital as indicated when a careful student should take it for this complaint, and explain why in the rationale either way.',
    '- Write the checklist about this patient, not a generic one: what the student must ask or do to reach the diagnosis and look after the patient. Cover all five categories and include the facts the patient holds back.',
    '- Pick a voice that fits the sex and the accent of the patient, and a mood that fits how they feel when the interview starts.',
  ].join('\n'),
].join('\n\n')

function exampleBlock(): string {
  const example = PATIENT_CASES.slice(0, 1).map((patient) =>
    JSON.stringify(sketch(patient), null, 2),
  )
  return example.length > 0
    ? `Here is a finished file that shows the style and the level of detail:\n\n<example>\n${example.join('')}\n</example>`
    : ''
}

function existingBlock(existing: readonly PatientCase[]): string {
  if (existing.length === 0) return 'There are no patient files yet.'
  const lines = existing.map(
    (patient) => `- ${patient.name}, ${patient.age}, ${patient.sex}: ${patient.diagnosis}`,
  )
  return `These patient files already exist:\n${lines.join('\n')}`
}

export function voiceFor(voice: string, sex: Sex): string {
  const voices: readonly string[] = PATIENT_VOICES[sex]
  return voices.includes(voice) ? voice : PATIENT_VOICES[sex][0]
}

export function stockAvatar(sex: Sex, index = 0): StockAvatar {
  const list = STOCK_AVATARS[sex]
  return list[index % list.length] ?? list[0]
}

export function isStockAvatar(model: string): boolean {
  return Object.values(STOCK_AVATARS).some((list) => list.some((stock) => stock.model === model))
}

export function checklistWithIds(
  items: readonly Pick<ChecklistItem, 'category' | 'label'>[],
  previous: readonly ChecklistItem[] = [],
): ChecklistItem[] {
  const taken: string[] = []
  return items.map((item) => {
    const label = item.label.trim()
    const match = previous.find(
      (old) =>
        old.label.trim() === label && old.category === item.category && !taken.includes(old.id),
    )
    const short = label.split(/\s+/).slice(0, PERSONA_GENERATION.checklistIdWords).join(' ')
    const id = match?.id ?? uniqueSlug(short, taken, 'item')
    taken.push(id)
    return {
      id,
      category: item.category,
      label,
      ...(match?.showInInterview && { showInInterview: true }),
    }
  })
}

export function sketch(draft: PersonaDraft): PersonaSketch {
  const vital = (instrument: (typeof INSTRUMENT_IDS)[number]) => {
    const found = draft.vitals.find((entry) => entry.instrument === instrument)
    return {
      value: found?.value ?? '',
      indicated: found?.indicated ?? false,
      rationale: found?.rationale ?? '',
    }
  }
  return {
    name: draft.name,
    age: draft.age !== null && Number.isFinite(draft.age) ? draft.age : null,
    sex: draft.sex,
    occupation: draft.occupation,
    setting: draft.setting,
    difficulty: draft.difficulty,
    minutes: draft.minutes !== null && Number.isFinite(draft.minutes) ? draft.minutes : null,
    mood: draft.avatar.mood,
    complaint: draft.complaint,
    quote: draft.quote,
    triageNote: draft.triageNote,
    vitals: { pulse: vital('pulse'), bp: vital('bp'), spo2: vital('spo2'), temp: vital('temp') },
    greeting: draft.greeting,
    manner: draft.manner,
    facts: draft.facts,
    concern: draft.concern,
    diagnosis: draft.diagnosis,
    differentials: draft.differentials,
    teachingPoint: draft.teachingPoint,
    medications: draft.medications.map(({ id, role, rationale }) => ({ id, role, rationale })),
    voice: draft.voice,
    vocabulary: draft.vocabulary ?? [],
    checklist: draft.checklist.map(({ category, label }) => ({ category, label })),
  }
}

export function toPatientCase(
  persona: GeneratedPersona,
  identity: { id: string; avatar: Avatar },
  previousChecklist: readonly ChecklistItem[] = [],
): PatientCase {
  return tidyCase({
    id: identity.id,
    name: persona.name,
    age: Math.round(persona.age),
    sex: persona.sex,
    occupation: persona.occupation,
    setting: persona.setting,
    difficulty: persona.difficulty,
    minutes: Math.round(persona.minutes),
    avatar: { ...identity.avatar, mood: persona.mood },
    complaint: persona.complaint,
    quote: persona.quote,
    triageNote: persona.triageNote,
    vitals: INSTRUMENT_IDS.map((instrument) => ({
      instrument,
      ...VITAL_TEMPLATES[instrument],
      value: persona.vitals[instrument].value,
      indicated: persona.vitals[instrument].indicated,
      rationale: persona.vitals[instrument].rationale,
    })),
    greeting: persona.greeting,
    manner: persona.manner,
    facts: persona.facts,
    concern: persona.concern,
    diagnosis: persona.diagnosis,
    differentials: persona.differentials,
    teachingPoint: persona.teachingPoint,
    medications: persona.medications,
    voice: voiceFor(persona.voice, persona.sex),
    vocabulary: persona.vocabulary.slice(0, MAX_VOCABULARY_TERMS),
    checklist: checklistWithIds(persona.checklist, previousChecklist),
  })
}

function copyField<K extends keyof PatientCase>(
  target: PatientCase,
  source: PatientCase,
  key: K,
): void {
  target[key] = source[key]
}

export function applyPersonaEdit(draft: PatientCase, edit: PersonaEdit): AppliedEdit {
  const changed = [...new Set(edit.changed)]
  const result = toPatientCase(
    edit.persona,
    { id: draft.id, avatar: draft.avatar },
    draft.checklist,
  )
  const next: PatientCase = { ...draft, avatar: { ...draft.avatar } }

  for (const field of changed) {
    if (field === 'mood') next.avatar.mood = result.avatar.mood
    else copyField(next, result, field)
  }

  if (next.sex !== draft.sex) {
    if (!changed.includes('voice') && voiceFor(next.voice, next.sex) !== next.voice) {
      next.voice = voiceFor(next.voice, next.sex)
      changed.push('voice')
    }
    if (isStockAvatar(draft.avatar.model)) {
      next.avatar = { ...stockAvatar(next.sex), mood: next.avatar.mood }
    }
  }
  if (!next.avatar.model) next.avatar = { ...stockAvatar(next.sex), mood: next.avatar.mood }

  return { next, changed }
}

export function newPersonas(
  generated: readonly GeneratedPersona[],
  taken: readonly string[],
): PatientCase[] {
  const ids = [...taken]
  const seen: Record<Sex, number> = { female: 0, male: 0 }
  return generated.map((persona) => {
    const id = caseIdFromName(persona.name, ids)
    ids.push(id)
    const avatar = { ...stockAvatar(persona.sex, seen[persona.sex]), mood: persona.mood }
    seen[persona.sex] += 1
    return toPatientCase(persona, { id, avatar })
  })
}

export function planBriefs(briefs: readonly string[], instruction: string): string[] {
  const kept = briefs
    .map((brief) => brief.trim())
    .filter((brief) => brief.length > 0)
    .slice(0, PERSONA_GENERATION.maxPersonas)
  return kept.length > 0 ? kept : [instruction.trim()]
}

export function buildPersonaPlanPrompt(
  instruction: string,
  existing: readonly PatientCase[],
): DebriefPrompt {
  const system = [
    'You plan new patient files for VIP, a training app in which medical students take a history by voice from a virtual patient.',
    [
      'Turn the request into one brief per new patient:',
      `- Write as many briefs as the request asks for, and at most ${PERSONA_GENERATION.maxPersonas}. When it does not say how many, write one.`,
      '- Each brief is one or two sentences with the age, sex, setting, presenting complaint, underlying diagnosis and difficulty, plus anything else the request asks for.',
      '- Fill in what the request leaves open with realistic, varied choices.',
      '- Unless the request says otherwise, make the patients differ from each other and from the files that already exist, in diagnosis, age and background.',
    ].join('\n'),
  ].join('\n\n')

  const user = [
    existingBlock(existing),
    `<request>\n${instruction.trim()}\n</request>`,
    'Write the briefs.',
  ].join('\n\n')

  return { system, user }
}

export function buildPersonaCreatePrompt(
  brief: string,
  briefs: readonly string[],
  existing: readonly PatientCase[],
): DebriefPrompt {
  const system = [PERSONA_GUIDE, exampleBlock()].filter(Boolean).join('\n\n')
  const others = briefs.filter((other) => other !== brief)

  const user = [
    existingBlock(existing),
    others.length > 0
      ? `Other patients are being written at the same time. Do not repeat them:\n${others.map((other) => `- ${other}`).join('\n')}`
      : '',
    `<brief>\n${brief.trim()}\n</brief>`,
    'Write the complete patient file for this brief.',
  ]
    .filter(Boolean)
    .join('\n\n')

  return { system, user }
}

export function buildPersonaEditPrompt(draft: PersonaDraft, instruction: string): DebriefPrompt {
  const system = [
    PERSONA_GUIDE,
    exampleBlock(),
    [
      'You are editing an existing file for its author:',
      '- Change only what the request asks for. When it asks you to fill in, complete or finish the file, fill every empty field and leave filled ones alone.',
      '- Keep the rest of the file consistent with your change. If a new diagnosis needs different facts, vitals or checklist items, change those too.',
      '- Return the whole file in persona. Copy every field you do not change exactly as it is.',
      '- List in changed every field you changed, and no field you copied.',
      '- An empty string, an empty list or null means the author has not filled that field yet.',
    ].join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n')

  const user = [
    `<file>\n${JSON.stringify(sketch(draft), null, 2)}\n</file>`,
    `<request>\n${instruction.trim()}\n</request>`,
    'Edit the file.',
  ].join('\n\n')

  return { system, user }
}
