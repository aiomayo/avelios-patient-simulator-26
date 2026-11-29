import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { checkAvatarModel } from '../engine/domain/avatarModel'
import { checkVoiceSample } from '../engine/domain/voiceSample'

const MODELS = new URL('../public/avatars/', import.meta.url)
const SAMPLES = new URL('../public/voice-samples/', import.meta.url)

describe('seed personas', () => {
  const avatars = [...new Map(PATIENT_CASES.map(({ avatar }) => [avatar.model, avatar])).values()]

  it('gives every persona its own model', () => {
    expect(avatars).toHaveLength(PATIENT_CASES.length)
  })

  it.each(avatars)('ships $model in public/avatars with the $rig rig', async ({ model, rig }) => {
    const checked = checkAvatarModel(new Uint8Array(await readFile(new URL(model, MODELS))))
    expect(checked).toEqual({ ok: true, rig })
  })

  const samples = PATIENT_CASES.flatMap(({ voiceSample }) => (voiceSample ? [voiceSample] : []))

  it.each(samples)('ships %s in public/voice-samples', async (sample) => {
    const checked = checkVoiceSample(new Uint8Array(await readFile(new URL(sample, SAMPLES))))
    expect(checked.ok).toBe(true)
  })
})
