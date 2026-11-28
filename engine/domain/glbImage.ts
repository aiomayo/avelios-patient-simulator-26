const GLB_MAGIC = 0x46546c67
const GLB_VERSION = 2
const JSON_CHUNK = 0x4e4f534a
const BIN_CHUNK = 0x004e4942
const HEADER_BYTES = 12
const CHUNK_HEADER_BYTES = 8
const ALIGNMENT = 4
const JSON_PADDING = 0x20

interface BufferView {
  buffer: number
  byteOffset?: number
  byteLength: number
  extensions?: { EXT_meshopt_compression?: { buffer: number; byteOffset?: number } }
}

interface GltfJson {
  buffers?: { byteLength: number }[]
  bufferViews?: BufferView[]
  images?: { name?: string; bufferView?: number; mimeType?: string }[]
}

interface Glb {
  json: GltfJson
  bin: Uint8Array
}

export interface GlbImage {
  name: string
  bytes: Uint8Array
  mimeType: string
}

function padTo(length: number): number {
  return Math.ceil(length / ALIGNMENT) * ALIGNMENT
}

function readGlb(bytes: Uint8Array): Glb {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== GLB_MAGIC || view.getUint32(4, true) !== GLB_VERSION) {
    throw new Error('Not a binary glTF 2.0 file')
  }
  const jsonLength = view.getUint32(HEADER_BYTES, true)
  if (view.getUint32(HEADER_BYTES + 4, true) !== JSON_CHUNK) throw new Error('Missing JSON chunk')
  const jsonStart = HEADER_BYTES + CHUNK_HEADER_BYTES
  const json = JSON.parse(
    new TextDecoder().decode(bytes.subarray(jsonStart, jsonStart + jsonLength)),
  ) as GltfJson
  const binHeader = jsonStart + jsonLength
  if (binHeader + CHUNK_HEADER_BYTES > bytes.byteLength) return { json, bin: new Uint8Array() }
  if (view.getUint32(binHeader + 4, true) !== BIN_CHUNK) throw new Error('Missing BIN chunk')
  const binStart = binHeader + CHUNK_HEADER_BYTES
  const bin = bytes.subarray(binStart, binStart + view.getUint32(binHeader, true))
  return { json, bin }
}

function writeGlb({ json, bin }: Glb): Uint8Array {
  const text = new TextEncoder().encode(JSON.stringify(json))
  const jsonLength = padTo(text.byteLength)
  const binLength = padTo(bin.byteLength)
  const total = HEADER_BYTES + CHUNK_HEADER_BYTES * 2 + jsonLength + binLength
  const bytes = new Uint8Array(total)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, GLB_MAGIC, true)
  view.setUint32(4, GLB_VERSION, true)
  view.setUint32(8, total, true)
  view.setUint32(HEADER_BYTES, jsonLength, true)
  view.setUint32(HEADER_BYTES + 4, JSON_CHUNK, true)
  const jsonStart = HEADER_BYTES + CHUNK_HEADER_BYTES
  bytes.fill(JSON_PADDING, jsonStart, jsonStart + jsonLength)
  bytes.set(text, jsonStart)
  const binHeader = jsonStart + jsonLength
  view.setUint32(binHeader, binLength, true)
  view.setUint32(binHeader + 4, BIN_CHUNK, true)
  bytes.set(bin, binHeader + CHUNK_HEADER_BYTES)
  return bytes
}

function imageView(json: GltfJson, name: string): { index: number; view: BufferView } {
  const index = (json.images ?? []).findIndex((image) => image.name === name)
  const viewIndex = json.images?.[index]?.bufferView
  const view = viewIndex === undefined ? undefined : json.bufferViews?.[viewIndex]
  if (index < 0 || !view || view.buffer !== 0) {
    throw new Error(`No embedded image named ${name}`)
  }
  return { index, view }
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.byteLength === b.byteLength && a.every((byte, index) => byte === b[index])
}

function replaceImage(glb: Glb, image: GlbImage): Glb {
  const { index, view } = imageView(glb.json, image.name)
  const start = view.byteOffset ?? 0
  const end = start + view.byteLength
  const shift = padTo(image.bytes.byteLength - view.byteLength)
  const slot = view.byteLength + shift

  const bin = new Uint8Array(glb.bin.byteLength + shift)
  bin.set(glb.bin.subarray(0, start))
  bin.set(image.bytes, start)
  bin.set(glb.bin.subarray(end), start + slot)

  const moved = (offset: number | undefined) =>
    (offset ?? 0) >= end ? (offset ?? 0) + shift : offset
  const bufferViews = (glb.json.bufferViews ?? []).map((candidate) => {
    if (candidate === view) return { ...candidate, byteLength: image.bytes.byteLength }
    const meshopt = candidate.extensions?.EXT_meshopt_compression
    return {
      ...candidate,
      ...(candidate.buffer === 0 && { byteOffset: moved(candidate.byteOffset) }),
      ...(meshopt?.buffer === 0 && {
        extensions: {
          ...candidate.extensions,
          EXT_meshopt_compression: { ...meshopt, byteOffset: moved(meshopt.byteOffset) },
        },
      }),
    }
  })
  const images = (glb.json.images ?? []).map((candidate, position) =>
    position === index ? { ...candidate, mimeType: image.mimeType } : candidate,
  )
  const buffers = (glb.json.buffers ?? []).map((buffer, position) =>
    position === 0 ? { ...buffer, byteLength: bin.byteLength } : buffer,
  )
  return { json: { ...glb.json, buffers, bufferViews, images }, bin }
}

function imageBytes(glb: Glb, name: string): Uint8Array {
  const { view } = imageView(glb.json, name)
  const start = view.byteOffset ?? 0
  return glb.bin.subarray(start, start + view.byteLength)
}

export function glbImageBytes(bytes: Uint8Array, name: string): Uint8Array {
  return imageBytes(readGlb(bytes), name)
}

export function replaceGlbImages(bytes: Uint8Array, images: readonly GlbImage[]): Uint8Array {
  const glb = readGlb(bytes)
  const pending = images.filter((image) => !sameBytes(imageBytes(glb, image.name), image.bytes))
  if (pending.length === 0) return bytes
  return writeGlb(pending.reduce(replaceImage, glb))
}
