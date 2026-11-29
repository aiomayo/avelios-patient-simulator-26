import { createHash } from 'node:crypto'
import { access, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

interface Photo {
  file: string
  url: string
  sha256: string
}

const PHOTOS: Photo[] = [
  {
    file: 'aspirin.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Regular_strength_enteric_coated_aspirin_tablets.jpg/330px-Regular_strength_enteric_coated_aspirin_tablets.jpg',
    sha256: '6db01ccbf84c9811214de7afe72303f79fbc8f8ceba8bc57ab62d55135c02d32',
  },
  {
    file: 'glyceryl-trinitrate.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/GTN_spray.jpg/250px-GTN_spray.jpg',
    sha256: 'b86d50a2f86307b61217b03fe1f261775845974ef2d887e1f5a93a879a46c12b',
  },
  {
    file: 'clopidogrel.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Clopidogrel_1.jpg/330px-Clopidogrel_1.jpg',
    sha256: 'ca3722a4f968886ec8d73d8ff4b5bee6901eb82f37d0d891b80a30e841086f30',
  },
  {
    file: 'heparin.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Heparin_5000_IU-1ml_vial_white_background.jpg/250px-Heparin_5000_IU-1ml_vial_white_background.jpg',
    sha256: '14c6f1d56e1c533b85d8acbb281468a304c8e9f6178879cd3c3d5c56a98baf7b',
  },
  {
    file: 'morphine.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Morphin_1%25_vial_on_white_background.jpg/250px-Morphin_1%25_vial_on_white_background.jpg',
    sha256: 'f18c5cfa41564218954bef7f1e49616733ae0427525a165fed721eb9ec574ee6',
  },
  {
    file: 'paracetamol.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Paracetamol_650.jpg/330px-Paracetamol_650.jpg',
    sha256: '1a41f11e784fa9689bbe5a3cad439161e99154754098362b5d5d69f1de92d7c0',
  },
  {
    file: 'ibuprofen.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Pile_of_200mg_generic_Ibuprofen_tablets.jpg/330px-Pile_of_200mg_generic_Ibuprofen_tablets.jpg',
    sha256: 'efd30f61e1149c57fb8878ef60009dd491fd5d476b697780746b62d6b19b2dcf',
  },
  {
    file: 'tranexamic-acid.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Tranexamic_acid_%28cropped%29.jpg/330px-Tranexamic_acid_%28cropped%29.jpg',
    sha256: '865239bd7c230a0400fee230f43c1b2c907eb70e4243db0954cda7b45bb0a3f0',
  },
  {
    file: 'oseltamivir.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/A_Tamiflu_%28oseltamivir%29_capsule.jpg/330px-A_Tamiflu_%28oseltamivir%29_capsule.jpg',
    sha256: '66f4919cf10f43f0b0148f3504202dfbd949268c598f71a6908d330228bcabc8',
  },
  {
    file: 'oral-rehydration-salts.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Oral_Rehydration_Salts_BP-UNICEF.jpg/330px-Oral_Rehydration_Salts_BP-UNICEF.jpg',
    sha256: '94391928710635b7c6ae4f2b97e59cdfcf78e31011da3be2f9f3c8e0b65abe70',
  },
  {
    file: 'sodium-chloride.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/NaCl_0%2C9%25_500ml_white_background.jpg/250px-NaCl_0%2C9%25_500ml_white_background.jpg',
    sha256: '7b95a249d3f60e7f1c89ed016245457cdca31261f8c5d786d66bf9af63b6106e',
  },
  {
    file: 'glucose-tablets.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Glucose_2.jpg/330px-Glucose_2.jpg',
    sha256: 'fbff545248228b00ec318784c9102a5e1f314a5d36d22c9c4c32e3e6edb1a4bd',
  },
  {
    file: 'glucagon.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Glucagon_emergency_rescue_kits_image.jpg/330px-Glucagon_emergency_rescue_kits_image.jpg',
    sha256: '50d01fd9a3644b77c2a74d3d561782a3b7dd9f1980f16b58063e607bc5c96778',
  },
  {
    file: 'insulin.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/NovoRapid_insulin_pen_3ml.jpg/330px-NovoRapid_insulin_pen_3ml.jpg',
    sha256: '0169c13d794f76a270d8abdc6ba7e2b9a5a286e78fc6e533f3942c2d795a25c4',
  },
  {
    file: 'amoxicillin.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Amoxicillin_500mg_capsules_on_a_plate_%28Sandoz%29.jpg/330px-Amoxicillin_500mg_capsules_on_a_plate_%28Sandoz%29.jpg',
    sha256: 'e672a464f4e8ae4519ebc2d4fcfe2a8e4c97f0b439e813c78b6ae999d3e17cd8',
  },
  {
    file: 'ceftriaxone.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/%D0%A6%D0%B5%D1%84%D1%82%D1%80%D0%B8%D0%B0%D0%BA%D1%81%D0%BE%D0%BD_1.jpg/330px-%D0%A6%D0%B5%D1%84%D1%82%D1%80%D0%B8%D0%B0%D0%BA%D1%81%D0%BE%D0%BD_1.jpg',
    sha256: '2ddf3459113670d72c4db3d9971babceb6651c60a1d6949088cbeb3f91a31a9e',
  },
  {
    file: 'metoprolol.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Metoprolol_1_%28cropped%29.jpg/330px-Metoprolol_1_%28cropped%29.jpg',
    sha256: '7ff5260f8908bb6a60673c1d242a2775ed887372731dae24769c0f6ea9a7da54',
  },
  {
    file: 'furosemide.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Furosemide_%28cropped%29.jpg/330px-Furosemide_%28cropped%29.jpg',
    sha256: '29d62e20bc62407489a649be11fc0c98c915c464ba84e4364f2b314b1cdc052d',
  },
  {
    file: 'salbutamol.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Ventolin_Inhaler_N_100_ug_inh.jpg/330px-Ventolin_Inhaler_N_100_ug_inh.jpg',
    sha256: '0b0e6531b86e490e135fe741278b75944d827fb0bfaab242d7d716544daeb8b3',
  },
  {
    file: 'prednisolone.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Predonine_5mg%E6%97%A5%E6%9C%AC%E7%99%BA%E5%A3%B2%E5%93%81%E3%83%97%E3%83%AC%E3%83%89%E3%83%8B%E3%83%B35mg.jpg/330px-Predonine_5mg%E6%97%A5%E6%9C%AC%E7%99%BA%E5%A3%B2%E5%93%81%E3%83%97%E3%83%AC%E3%83%89%E3%83%8B%E3%83%B35mg.jpg',
    sha256: 'fe8b2f1300edca32436e54fa33df7c6f5364db6cc8aa0b05ea1b7ae9f6735ffe',
  },
  {
    file: 'omeprazole.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Omeprazole_20mg.jpg/330px-Omeprazole_20mg.jpg',
    sha256: 'a0aa94b1f849f3c2ee1be8b43997768ad3665b0c2c66280aeda4187061bf9af1',
  },
  {
    file: 'metformin.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Siofor_500_mg_tbl.jpg/330px-Siofor_500_mg_tbl.jpg',
    sha256: '341d28e3294c23a3f199b4b84f4aa01e5540c09e1966125ce293fbbea9d4973c',
  },
  {
    file: 'ondansetron.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/000817lg_Zofran_8_MG_Oral_Tablet.jpg/330px-000817lg_Zofran_8_MG_Oral_Tablet.jpg',
    sha256: '4f6e123f39a809275712c3185fa10484965be6d8bfb62edc8363977d7336cad4',
  },
  {
    file: 'loperamide.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/2023_Loperamid_2_mg.jpg/330px-2023_Loperamid_2_mg.jpg',
    sha256: '96bb29a2f10de56edb836d8d1220ae4d9d58048bf7e1e31b01679020ef5f8298',
  },
  {
    file: 'diazepam.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Diazepam%2C_strips_10_mg_%28Valium%29.jpg/330px-Diazepam%2C_strips_10_mg_%28Valium%29.jpg',
    sha256: 'a8d6afe9eee3ce8c19e8f080c25962be9c5a5b142339211f95e1e1c67aa7ff88',
  },
  {
    file: 'adrenaline.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Adrenalina_autoinyector9.JPG/330px-Adrenalina_autoinyector9.JPG',
    sha256: '2333379403dcf61fe0a6dee4d36cb60394d36340ae658e90b595a954d0e48e7e',
  },
  {
    file: 'naloxone.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Naloxone_3.jpg/330px-Naloxone_3.jpg',
    sha256: 'a362b70e7028ebcaf0c394da0e4fd8f0775e624cff3b7d8a75849a13373e3760',
  },
  {
    file: 'atorvastatin.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Atorvastatin_varieties.jpg/330px-Atorvastatin_varieties.jpg',
    sha256: 'dddd3dda501a176b1fa356520fc5e5f189ed688601d102b92c90df5063a4d8f8',
  },
  {
    file: 'ramipril.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Ramipril_1.25_MG_Oral_Capsule.jpg/330px-Ramipril_1.25_MG_Oral_Capsule.jpg',
    sha256: '09021fd3ecc333ce51c12283162641ec024c5d259bccd627f65cdcc1b881a10f',
  },
]

const USER_AGENT = 'vip-medication-catalogue/1.0'
const PAUSE_MS = 1200

const force = process.argv.includes('--force')
const directory = new URL('../public/medications/', import.meta.url)

async function exists(url: URL) {
  try {
    await access(url)
    return true
  } catch {
    return false
  }
}

async function download({ url, sha256 }: Photo): Promise<Uint8Array> {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const actual = createHash('sha256').update(bytes).digest('hex')
  if (actual !== sha256) throw new Error(`checksum mismatch, got ${actual}`)
  return bytes
}

async function fetchPhoto(photo: Photo): Promise<string> {
  const target = new URL(photo.file, directory)
  if (!force && (await exists(target))) return 'kept'
  const bytes = await download(photo)
  await writeFile(target, bytes)
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
  return `fetched ${(bytes.byteLength / 1024).toFixed(0)} KB`
}

await mkdir(directory, { recursive: true })

let failed = false
for (const photo of PHOTOS) {
  try {
    console.log(`${photo.file}: ${await fetchPhoto(photo)}`)
  } catch (error) {
    failed = true
    console.error(`${photo.file}: ${error instanceof Error ? error.message : error}`)
  }
}

console.log(`Medication photos are in ${fileURLToPath(directory)}`)
if (failed) process.exitCode = 1
