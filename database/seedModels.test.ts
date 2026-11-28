import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { checkAvatarModel } from '../engine/domain/avatarModel'

const MODELS = new URL('../public/avatars/', import.meta.url)

describe('seed personas', () => {
  const avatars = [...new Map(PATIENT_CASES.map(({ avatar }) => [avatar.model, avatar])).values()]

  it.each(avatars)('ships $model in public/avatars with the $rig rig', async ({ model, rig }) => {
    const checked = checkAvatarModel(new Uint8Array(await readFile(new URL(model, MODELS))))
    expect(checked).toEqual({ ok: true, rig })
  })
})
