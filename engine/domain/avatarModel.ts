import {
  AVATAR_MODEL_BONES,
  AVATAR_MODEL_EXTENSION,
  AVATAR_MODEL_LISTED,
  AVATAR_MODEL_MAX_MB,
  AVATAR_MODEL_SHAPES,
} from '../config/avatar'
import type { AvatarRig } from '../schemas/avatar'

const GLB_MAGIC = 0x46546c67
const GLB_VERSION = 2
const JSON_CHUNK = 0x4e4f534a
const JSON_START = 20
const BYTES_PER_MB = 1024 * 1024

export const AVATAR_MODEL_MAX_BYTES = AVATAR_MODEL_MAX_MB * BYTES_PER_MB

export type AvatarModelCheck = { ok: true; rig: AvatarRig } | { ok: false; problem: string }

interface GltfDocument {
  asset?: { generator?: unknown }
  nodes?: { name?: unknown }[]
  meshes?: { extras?: { targetNames?: unknown } }[]
}

export interface PickedFile {
  name: string
  size: number
}

export function avatarFileProblem(file: PickedFile): string | null {
  if (!file.name.toLowerCase().endsWith(AVATAR_MODEL_EXTENSION)) {
    return `Choose a ${AVATAR_MODEL_EXTENSION} file`
  }
  return avatarSizeProblem(file.size)
}

export function avatarSizeProblem(size: number): string | null {
  if (size === 0) return 'The file is empty'
  if (size > AVATAR_MODEL_MAX_BYTES) return `The file is larger than ${AVATAR_MODEL_MAX_MB} MB`
  return null
}

function readDocument(bytes: Uint8Array): GltfDocument | null {
  if (bytes.byteLength < JSON_START) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== GLB_MAGIC || view.getUint32(4, true) !== GLB_VERSION) return null
  const length = view.getUint32(12, true)
  if (view.getUint32(16, true) !== JSON_CHUNK || JSON_START + length > bytes.byteLength) return null
  try {
    const parsed: unknown = JSON.parse(
      new TextDecoder().decode(bytes.subarray(JSON_START, JSON_START + length)),
    )
    return typeof parsed === 'object' && parsed !== null ? (parsed as GltfDocument) : null
  } catch {
    return null
  }
}

function nodeNames(document: GltfDocument): Set<string> {
  const names = (document.nodes ?? []).map((node) => node.name)
  return new Set(names.filter((name): name is string => typeof name === 'string'))
}

function shapeNames(document: GltfDocument): Set<string> {
  const names = (document.meshes ?? []).flatMap((mesh) => {
    const targets = mesh.extras?.targetNames
    return Array.isArray(targets) ? targets : []
  })
  return new Set(names.filter((name): name is string => typeof name === 'string'))
}

function listed(missing: readonly string[]): string {
  const shown = missing.slice(0, AVATAR_MODEL_LISTED).join(', ')
  const more = missing.length - AVATAR_MODEL_LISTED
  return more > 0 ? `${shown} and ${more} more` : shown
}

export function avatarRig(generator: string, bones: ReadonlySet<string>): AvatarRig {
  if (/avaturn/i.test(generator)) return 'avaturn'
  if (bones.has('Neck1') || bones.has('Neck2')) return 'avatarsdk'
  return 'mpfb'
}

export function checkAvatarModel(bytes: Uint8Array): AvatarModelCheck {
  const tooBig = avatarSizeProblem(bytes.byteLength)
  if (tooBig) return { ok: false, problem: tooBig }
  const document = readDocument(bytes)
  if (!document) return { ok: false, problem: 'This is not a binary glTF (.glb) model' }

  const bones = nodeNames(document)
  const missingBones = AVATAR_MODEL_BONES.filter((bone) => !bones.has(bone))
  if (missingBones.length > 0) {
    return { ok: false, problem: `The skeleton is missing ${listed(missingBones)}` }
  }

  const shapes = shapeNames(document)
  const missingShapes = AVATAR_MODEL_SHAPES.filter((shape) => !shapes.has(shape))
  if (missingShapes.length > 0) {
    return { ok: false, problem: `The face is missing ${listed(missingShapes)}` }
  }

  const generator = typeof document.asset?.generator === 'string' ? document.asset.generator : ''
  return { ok: true, rig: avatarRig(generator, bones) }
}
