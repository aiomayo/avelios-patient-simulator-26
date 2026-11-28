import { describe, expect, it } from 'vitest'
import { AVATAR_MODEL_BONES, AVATAR_MODEL_SHAPES } from '~engine/config/avatar'
import {
  AVATAR_MODEL_MAX_BYTES,
  avatarFileProblem,
  avatarRig,
  checkAvatarModel,
} from '~engine/domain/avatarModel'

interface Model {
  generator?: string
  bones?: readonly string[]
  shapes?: readonly string[]
}

function glb(json: string, { magic = 0x46546c67, version = 2 } = {}): Uint8Array {
  const text = new TextEncoder().encode(json)
  const padded = Math.ceil(text.byteLength / 4) * 4
  const bytes = new Uint8Array(20 + padded).fill(0x20)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, magic, true)
  view.setUint32(4, version, true)
  view.setUint32(8, bytes.byteLength, true)
  view.setUint32(12, padded, true)
  view.setUint32(16, 0x4e4f534a, true)
  bytes.set(text, 20)
  return bytes
}

function model({
  generator = 'Blender',
  bones = AVATAR_MODEL_BONES,
  shapes = AVATAR_MODEL_SHAPES,
}: Model = {}): Uint8Array {
  return glb(
    JSON.stringify({
      asset: { version: '2.0', generator },
      nodes: [{ name: 'Armature' }, ...bones.map((name) => ({ name }))],
      meshes: [{ name: 'Head', extras: { targetNames: shapes } }],
    }),
  )
}

describe('avatarFileProblem', () => {
  it('accepts a .glb of any case within the size limit', () => {
    expect(avatarFileProblem({ name: 'Robert.GLB', size: 1024 })).toBeNull()
  })

  it('rejects other file types', () => {
    expect(avatarFileProblem({ name: 'robert.gltf', size: 1024 })).toBe('Choose a .glb file')
  })

  it('rejects empty and oversized files', () => {
    expect(avatarFileProblem({ name: 'a.glb', size: 0 })).toBe('The file is empty')
    expect(avatarFileProblem({ name: 'a.glb', size: AVATAR_MODEL_MAX_BYTES + 1 })).toBe(
      'The file is larger than 32 MB',
    )
  })
})

describe('avatarRig', () => {
  it('recognises Avaturn exports by their generator', () => {
    expect(avatarRig('Avaturn.me | Blender', new Set())).toBe('avaturn')
  })

  it('recognises Avatar SDK skeletons by their split neck', () => {
    expect(avatarRig('Khronos glTF Blender I/O', new Set(['Neck', 'Neck1']))).toBe('avatarsdk')
  })

  it('falls back to the rig without retargeting', () => {
    expect(avatarRig('glTF-Transform', new Set(['Neck']))).toBe('mpfb')
  })
})

describe('checkAvatarModel', () => {
  it('accepts a complete model and reports its rig', () => {
    expect(checkAvatarModel(model())).toEqual({ ok: true, rig: 'mpfb' })
    expect(checkAvatarModel(model({ generator: 'Avaturn.me' }))).toEqual({
      ok: true,
      rig: 'avaturn',
    })
  })

  it('rejects bytes that are not a binary glTF', () => {
    const problem = 'This is not a binary glTF (.glb) model'
    expect(checkAvatarModel(new TextEncoder().encode('{"asset":{}}'))).toEqual({
      ok: false,
      problem,
    })
    expect(checkAvatarModel(glb('{}', { version: 1 }))).toEqual({ ok: false, problem })
    expect(checkAvatarModel(glb('{not json'))).toEqual({ ok: false, problem })
  })

  it('rejects a chunk length that runs past the end of the file', () => {
    const bytes = model()
    new DataView(bytes.buffer).setUint32(12, bytes.byteLength, true)
    expect(checkAvatarModel(bytes).ok).toBe(false)
  })

  it('names the first missing bones', () => {
    const bones = AVATAR_MODEL_BONES.filter((bone) => !bone.endsWith('Eye') && bone !== 'Head')
    expect(checkAvatarModel(model({ bones }))).toEqual({
      ok: false,
      problem: 'The skeleton is missing Head, LeftEye, RightEye',
    })
  })

  it('counts the missing face shapes it does not name', () => {
    expect(checkAvatarModel(model({ shapes: [] }))).toEqual({
      ok: false,
      problem: `The face is missing eyeBlinkLeft, eyeBlinkRight, jawOpen and ${AVATAR_MODEL_SHAPES.length - 3} more`,
    })
  })

  it('rejects a file over the size limit before reading it', () => {
    expect(checkAvatarModel(new Uint8Array(AVATAR_MODEL_MAX_BYTES + 1))).toEqual({
      ok: false,
      problem: 'The file is larger than 32 MB',
    })
  })
})
