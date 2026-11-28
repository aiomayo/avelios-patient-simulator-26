import { describe, expect, it } from 'vitest'
import { glbImageBytes, replaceGlbImages } from '~engine/domain/glbImage'

const encoder = new TextEncoder()

function bytes(...values: number[]): Uint8Array {
  return Uint8Array.from(values)
}

function glb(json: object, bin: Uint8Array): Uint8Array {
  const text = encoder.encode(JSON.stringify(json))
  const jsonLength = Math.ceil(text.byteLength / 4) * 4
  const binLength = Math.ceil(bin.byteLength / 4) * 4
  const out = new Uint8Array(28 + jsonLength + binLength)
  const view = new DataView(out.buffer)
  view.setUint32(0, 0x46546c67, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, out.byteLength, true)
  view.setUint32(12, jsonLength, true)
  view.setUint32(16, 0x4e4f534a, true)
  out.fill(0x20, 20, 20 + jsonLength)
  out.set(text, 20)
  view.setUint32(20 + jsonLength, binLength, true)
  view.setUint32(24 + jsonLength, 0x004e4942, true)
  out.set(bin, 28 + jsonLength)
  return out
}

function readJson(file: Uint8Array) {
  const length = new DataView(file.buffer, file.byteOffset).getUint32(12, true)
  return JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + length)))
}

const model = () =>
  glb(
    {
      buffers: [{ byteLength: 16 }, { byteLength: 64 }],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: 4 },
        { buffer: 0, byteOffset: 4, byteLength: 3 },
        { buffer: 0, byteOffset: 8, byteLength: 4 },
        {
          buffer: 1,
          byteOffset: 0,
          byteLength: 64,
          extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: 12, byteLength: 4 } },
        },
      ],
      images: [
        { name: 'shirt', bufferView: 1, mimeType: 'image/jpeg' },
        { name: 'skin', bufferView: 2, mimeType: 'image/png' },
      ],
    },
    bytes(1, 1, 1, 1, 2, 2, 2, 0, 3, 3, 3, 3, 4, 4, 4, 4),
  )

describe('replaceGlbImages', () => {
  it('swaps the named image and moves the data behind it', () => {
    const shirt = bytes(9, 9, 9, 9, 9, 9)
    const result = replaceGlbImages(model(), [
      { name: 'shirt', bytes: shirt, mimeType: 'image/webp' },
    ])

    expect(glbImageBytes(result, 'shirt')).toEqual(shirt)
    expect(glbImageBytes(result, 'skin')).toEqual(bytes(3, 3, 3, 3))
    const json = readJson(result)
    expect(json.images[0].mimeType).toBe('image/webp')
    expect(json.bufferViews[0]).toMatchObject({ byteOffset: 0, byteLength: 4 })
    expect(json.bufferViews[3].byteOffset).toBe(0)
    expect(json.bufferViews[3].extensions.EXT_meshopt_compression.byteOffset).toBe(16)
    expect(json.bufferViews.map((view: { byteOffset: number }) => view.byteOffset % 4)).toEqual([
      0, 0, 0, 0,
    ])
    expect(json.buffers).toEqual([{ byteLength: 20 }, { byteLength: 64 }])
  })

  it('handles a smaller replacement', () => {
    const result = replaceGlbImages(model(), [
      { name: 'skin', bytes: bytes(7), mimeType: 'image/png' },
    ])

    expect(glbImageBytes(result, 'skin')).toEqual(bytes(7))
    expect(glbImageBytes(result, 'shirt')).toEqual(bytes(2, 2, 2))
    expect(readJson(result).bufferViews[3].extensions.EXT_meshopt_compression.byteOffset).toBe(12)
  })

  it('returns the same bytes when the image is already in place', () => {
    const original = model()
    const result = replaceGlbImages(original, [
      { name: 'shirt', bytes: bytes(2, 2, 2), mimeType: 'image/jpeg' },
    ])

    expect(result).toBe(original)
  })

  it('rejects an unknown image name', () => {
    expect(() =>
      replaceGlbImages(model(), [{ name: 'hat', bytes: bytes(1), mimeType: 'image/png' }]),
    ).toThrow('No embedded image named hat')
  })

  it('rejects files that are not binary glTF', () => {
    expect(() => replaceGlbImages(new Uint8Array(32), [])).toThrow('Not a binary glTF 2.0 file')
  })
})
