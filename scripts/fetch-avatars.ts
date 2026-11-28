import { createHash } from 'node:crypto'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { type GlbImage, replaceGlbImages } from '~engine'

const TALKINGHEAD =
  'https://raw.githubusercontent.com/met4citizen/TalkingHead/1563de184c19b310de4b636664d5835e2c74dbba/avatars'
const ESTATES =
  'https://raw.githubusercontent.com/shhhivam12/agora-virtual-estates/518a94c6a3535e29afc7e71de7d2d2a89989654f/apps/web/public/avatar'

interface Texture {
  image: string
  file: string
  mimeType: string
}

interface Avatar {
  file: string
  url: string
  sha256: string
  textures: Texture[]
}

const AVATARS: Avatar[] = [
  {
    file: 'avaturn.glb',
    url: `${TALKINGHEAD}/avaturn.glb`,
    sha256: 'f56e7a34e249597cff08ba7ef7ce597b61b66b455a21023f186e769caca0cdda',
    textures: [],
  },
  {
    file: 'avatarsdk.glb',
    url: `${TALKINGHEAD}/avatarsdk.glb`,
    sha256: '193c07c351f1f94b12b499ece3f8813432dbe902afe0b5dd6957e788a9a36605',
    textures: [
      { image: 'longsleeve_Debed_Color_1K', file: 'avatarsdk-shirt.jpg', mimeType: 'image/jpeg' },
    ],
  },
  {
    file: 'mpfb.glb',
    url: `${ESTATES}/mpfb.opt.glb`,
    sha256: 'e47493bf6e35a3bda3580acd4a8d9d5fd3d2c8f286fbba8401fc9b5d971a7af8',
    textures: [
      { image: 'female_casualsuit01_diffuse', file: 'mpfb-shirt.webp', mimeType: 'image/webp' },
    ],
  },
]

const force = process.argv.includes('--force')
const directory = new URL('../public/avatars/', import.meta.url)
const textures = new URL('./avatar-textures/', import.meta.url)

async function exists(url: URL) {
  try {
    await access(url)
    return true
  } catch {
    return false
  }
}

async function download({ url, sha256 }: Avatar): Promise<Uint8Array> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const actual = createHash('sha256').update(bytes).digest('hex')
  if (actual !== sha256) throw new Error(`checksum mismatch, got ${actual}`)
  return bytes
}

async function loadTextures(avatar: Avatar): Promise<GlbImage[]> {
  return Promise.all(
    avatar.textures.map(async ({ image, file, mimeType }) => ({
      name: image,
      bytes: new Uint8Array(await readFile(new URL(file, textures))),
      mimeType,
    })),
  )
}

async function fetchAvatar(avatar: Avatar): Promise<string> {
  const target = new URL(avatar.file, directory)
  const kept = !force && (await exists(target))
  const original = kept ? new Uint8Array(await readFile(target)) : await download(avatar)
  const patched = replaceGlbImages(original, await loadTextures(avatar))
  if (kept && patched === original) return 'kept'

  await writeFile(target, patched)
  const size = `${(patched.byteLength / 1024 / 1024).toFixed(1)} MB`
  return kept ? `retextured, ${size}` : `fetched ${size}`
}

await mkdir(directory, { recursive: true })

let failed = false
for (const avatar of AVATARS) {
  try {
    console.log(`${avatar.file}: ${await fetchAvatar(avatar)}`)
  } catch (error) {
    failed = true
    console.error(`${avatar.file}: ${error instanceof Error ? error.message : error}`)
  }
}

console.log(`Avatars are in ${fileURLToPath(directory)}`)
if (failed) process.exitCode = 1
