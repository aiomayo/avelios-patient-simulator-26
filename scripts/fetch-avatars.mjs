import { createHash } from 'node:crypto'
import { access, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const TALKINGHEAD =
  'https://raw.githubusercontent.com/met4citizen/TalkingHead/1563de184c19b310de4b636664d5835e2c74dbba/avatars'
const ESTATES =
  'https://raw.githubusercontent.com/shhhivam12/agora-virtual-estates/518a94c6a3535e29afc7e71de7d2d2a89989654f/apps/web/public/avatar'

const AVATARS = [
  {
    file: 'avaturn.glb',
    url: `${TALKINGHEAD}/avaturn.glb`,
    sha256: 'f56e7a34e249597cff08ba7ef7ce597b61b66b455a21023f186e769caca0cdda',
  },
  {
    file: 'avatarsdk.glb',
    url: `${TALKINGHEAD}/avatarsdk.glb`,
    sha256: '193c07c351f1f94b12b499ece3f8813432dbe902afe0b5dd6957e788a9a36605',
  },
  {
    file: 'mpfb.glb',
    url: `${ESTATES}/mpfb.opt.glb`,
    sha256: 'e47493bf6e35a3bda3580acd4a8d9d5fd3d2c8f286fbba8401fc9b5d971a7af8',
  },
]

const force = process.argv.includes('--force')
const directory = new URL('../public/avatars/', import.meta.url)

async function exists(url) {
  try {
    await access(url)
    return true
  } catch {
    return false
  }
}

async function fetchAvatar({ file, url, sha256 }) {
  const target = new URL(file, directory)
  if (!force && (await exists(target))) return 'kept'

  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const actual = createHash('sha256').update(bytes).digest('hex')
  if (actual !== sha256) throw new Error(`checksum mismatch, got ${actual}`)

  await writeFile(target, bytes)
  return `fetched ${(bytes.length / 1024 / 1024).toFixed(1)} MB`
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
