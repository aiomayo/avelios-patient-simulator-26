import type {
  Medication,
  MedicationForm,
  MedicationRole,
  TreatmentRole,
} from '../schemas/medication'

export const MEDICATION_LIMITS = {
  picks: 8,
  perCase: 12,
} as const

export const MEDICATION_IMAGE_PATH = '/medications/'

export const NEUTRAL_RATIONALE = 'Not part of the treatment for this patient.'

export const MEDICATION_FORM_LABELS: Record<MedicationForm, string> = {
  tablet: 'Tablet',
  capsule: 'Capsule',
  injection: 'Injection',
  infusion: 'Infusion',
  inhaler: 'Inhaler',
  spray: 'Spray',
  powder: 'Powder',
}

export const MEDICATION_ROLE_LABELS: Record<MedicationRole, string> = {
  indicated: 'Give',
  avoid: 'Avoid',
}

export const TREATMENT_VERDICT_LABELS: Record<TreatmentRole, { picked: string; skipped: string }> =
  {
    indicated: { picked: 'Given', skipped: 'Missed' },
    avoid: { picked: 'Harmful here', skipped: 'Rightly left out' },
    neutral: { picked: 'Not needed', skipped: 'Not needed' },
  }

export const MEDICATIONS = [
  {
    id: 'aspirin',
    name: 'Aspirin',
    drugClass: 'Antiplatelet',
    form: 'tablet',
    image: {
      file: 'aspirin.jpg',
      author: 'Ragesoss',
      license: 'CC BY-SA 4.0',
      source:
        'https://commons.wikimedia.org/wiki/File:Regular_strength_enteric_coated_aspirin_tablets.jpg',
    },
  },
  {
    id: 'glyceryl-trinitrate',
    name: 'Glyceryl trinitrate',
    drugClass: 'Nitrate',
    form: 'spray',
    image: {
      file: 'glyceryl-trinitrate.jpg',
      author: 'Whispyhistory',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:GTN_spray.jpg',
    },
  },
  {
    id: 'clopidogrel',
    name: 'Clopidogrel',
    drugClass: 'Antiplatelet',
    form: 'tablet',
    image: {
      file: 'clopidogrel.jpg',
      author: 'Mx. Granger',
      license: 'CC0',
      source: 'https://commons.wikimedia.org/wiki/File:Clopidogrel_1.jpg',
    },
  },
  {
    id: 'heparin',
    name: 'Heparin',
    drugClass: 'Anticoagulant',
    form: 'injection',
    image: {
      file: 'heparin.jpg',
      author: 'Wesalius',
      license: 'CC BY 4.0',
      source:
        'https://commons.wikimedia.org/wiki/File:Heparin_5000_IU-1ml_vial_white_background.jpg',
    },
  },
  {
    id: 'morphine',
    name: 'Morphine',
    drugClass: 'Opioid analgesic',
    form: 'injection',
    image: {
      file: 'morphine.jpg',
      author: 'Wesalius',
      license: 'CC BY 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Morphin_1%25_vial_on_white_background.jpg',
    },
  },
  {
    id: 'paracetamol',
    name: 'Paracetamol',
    drugClass: 'Analgesic and antipyretic',
    form: 'tablet',
    image: {
      file: 'paracetamol.jpg',
      author: 'Dineshkumar Nallaveerappan',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Paracetamol_650.jpg',
    },
  },
  {
    id: 'ibuprofen',
    name: 'Ibuprofen',
    drugClass: 'NSAID',
    form: 'tablet',
    image: {
      file: 'ibuprofen.jpg',
      author: 'Derrick Coetzee',
      license: 'CC0',
      source: 'https://commons.wikimedia.org/wiki/File:Pile_of_200mg_generic_Ibuprofen_tablets.jpg',
    },
  },
  {
    id: 'tranexamic-acid',
    name: 'Tranexamic acid',
    drugClass: 'Antifibrinolytic',
    form: 'injection',
    image: {
      file: 'tranexamic-acid.jpg',
      author: 'Mark Oniffrey',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Tranexamic_acid_(cropped).jpg',
    },
  },
  {
    id: 'oseltamivir',
    name: 'Oseltamivir',
    drugClass: 'Antiviral',
    form: 'capsule',
    image: {
      file: 'oseltamivir.jpg',
      author: 'Mk2010',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:A_Tamiflu_(oseltamivir)_capsule.jpg',
    },
  },
  {
    id: 'oral-rehydration-salts',
    name: 'Oral rehydration salts',
    drugClass: 'Electrolyte replacement',
    form: 'powder',
    image: {
      file: 'oral-rehydration-salts.jpg',
      author: 'Olle Gustavsson',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Oral_Rehydration_Salts_BP-UNICEF.jpg',
    },
  },
  {
    id: 'sodium-chloride',
    name: 'Sodium chloride 0.9%',
    drugClass: 'Crystalloid infusion',
    form: 'infusion',
    image: {
      file: 'sodium-chloride.jpg',
      author: 'Wesalius',
      license: 'CC BY 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:NaCl_0,9%25_500ml_white_background.jpg',
    },
  },
  {
    id: 'glucose-tablets',
    name: 'Glucose tablets',
    drugClass: 'Fast-acting glucose',
    form: 'tablet',
    image: {
      file: 'glucose-tablets.jpg',
      author: 'Paul Nasca',
      license: 'Public domain',
      source: 'https://commons.wikimedia.org/wiki/File:Glucose_2.jpg',
    },
  },
  {
    id: 'glucose-infusion',
    name: 'Glucose 10%',
    drugClass: 'Intravenous glucose',
    form: 'infusion',
    image: null,
  },
  {
    id: 'glucagon',
    name: 'Glucagon',
    drugClass: 'Hormone',
    form: 'injection',
    image: {
      file: 'glucagon.jpg',
      author: 'Mizi m',
      license: 'CC0',
      source: 'https://commons.wikimedia.org/wiki/File:Glucagon_emergency_rescue_kits_image.jpg',
    },
  },
  {
    id: 'alteplase',
    name: 'Alteplase',
    drugClass: 'Thrombolytic',
    form: 'injection',
    image: null,
  },
  {
    id: 'insulin',
    name: 'Insulin',
    drugClass: 'Insulin',
    form: 'injection',
    image: {
      file: 'insulin.jpg',
      author: 'Marius Vassnes',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:NovoRapid_insulin_pen_3ml.jpg',
    },
  },
  {
    id: 'amoxicillin',
    name: 'Amoxicillin',
    drugClass: 'Penicillin antibiotic',
    form: 'capsule',
    image: {
      file: 'amoxicillin.jpg',
      author: 'Henrysz',
      license: 'CC BY 4.0',
      source:
        'https://commons.wikimedia.org/wiki/File:Amoxicillin_500mg_capsules_on_a_plate_(Sandoz).jpg',
    },
  },
  {
    id: 'ceftriaxone',
    name: 'Ceftriaxone',
    drugClass: 'Cephalosporin antibiotic',
    form: 'injection',
    image: {
      file: 'ceftriaxone.jpg',
      author: 'BarbariSka88',
      license: 'CC0',
      source:
        'https://commons.wikimedia.org/wiki/File:%D0%A6%D0%B5%D1%84%D1%82%D1%80%D0%B8%D0%B0%D0%BA%D1%81%D0%BE%D0%BD_1.jpg',
    },
  },
  {
    id: 'metoprolol',
    name: 'Metoprolol',
    drugClass: 'Beta blocker',
    form: 'injection',
    image: {
      file: 'metoprolol.jpg',
      author: 'Mark Oniffrey',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Metoprolol_1_(cropped).jpg',
    },
  },
  {
    id: 'furosemide',
    name: 'Furosemide',
    drugClass: 'Loop diuretic',
    form: 'injection',
    image: {
      file: 'furosemide.jpg',
      author: 'Mark Oniffrey',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Furosemide_(cropped).jpg',
    },
  },
  {
    id: 'salbutamol',
    name: 'Salbutamol',
    drugClass: 'Beta-2 agonist',
    form: 'inhaler',
    image: {
      file: 'salbutamol.jpg',
      author: 'Tomino de WS',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Ventolin_Inhaler_N_100_ug_inh.jpg',
    },
  },
  {
    id: 'prednisolone',
    name: 'Prednisolone',
    drugClass: 'Corticosteroid',
    form: 'tablet',
    image: {
      file: 'prednisolone.jpg',
      author: 'ぱたごん',
      license: 'CC BY-SA 3.0',
      source:
        'https://commons.wikimedia.org/wiki/File:Predonine_5mg%E6%97%A5%E6%9C%AC%E7%99%BA%E5%A3%B2%E5%93%81%E3%83%97%E3%83%AC%E3%83%89%E3%83%8B%E3%83%B35mg.jpg',
    },
  },
  {
    id: 'omeprazole',
    name: 'Omeprazole',
    drugClass: 'Proton pump inhibitor',
    form: 'capsule',
    image: {
      file: 'omeprazole.jpg',
      author: 'Siufaiho',
      license: 'Public domain',
      source: 'https://commons.wikimedia.org/wiki/File:Omeprazole_20mg.jpg',
    },
  },
  {
    id: 'metformin',
    name: 'Metformin',
    drugClass: 'Biguanide',
    form: 'tablet',
    image: {
      file: 'metformin.jpg',
      author: 'Tomino de WS',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Siofor_500_mg_tbl.jpg',
    },
  },
  {
    id: 'ondansetron',
    name: 'Ondansetron',
    drugClass: 'Antiemetic',
    form: 'tablet',
    image: {
      file: 'ondansetron.jpg',
      author: 'NLM',
      license: 'Public domain',
      source: 'https://commons.wikimedia.org/wiki/File:000817lg_Zofran_8_MG_Oral_Tablet.jpg',
    },
  },
  {
    id: 'loperamide',
    name: 'Loperamide',
    drugClass: 'Antidiarrhoeal',
    form: 'tablet',
    image: {
      file: 'loperamide.jpg',
      author: 'Jacek Halicki',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:2023_Loperamid_2_mg.jpg',
    },
  },
  {
    id: 'diazepam',
    name: 'Diazepam',
    drugClass: 'Benzodiazepine',
    form: 'tablet',
    image: {
      file: 'diazepam.jpg',
      author: 'DMTrott',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Diazepam,_strips_10_mg_(Valium).jpg',
    },
  },
  {
    id: 'adrenaline',
    name: 'Adrenaline',
    drugClass: 'Sympathomimetic',
    form: 'injection',
    image: {
      file: 'adrenaline.jpg',
      author: 'AngelHM',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Adrenalina_autoinyector9.JPG',
    },
  },
  {
    id: 'naloxone',
    name: 'Naloxone',
    drugClass: 'Opioid antagonist',
    form: 'injection',
    image: {
      file: 'naloxone.jpg',
      author: 'Mark Oniffrey',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Naloxone_3.jpg',
    },
  },
  {
    id: 'atorvastatin',
    name: 'Atorvastatin',
    drugClass: 'Statin',
    form: 'tablet',
    image: {
      file: 'atorvastatin.jpg',
      author: 'Whispyhistory',
      license: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Atorvastatin_varieties.jpg',
    },
  },
  {
    id: 'ramipril',
    name: 'Ramipril',
    drugClass: 'ACE inhibitor',
    form: 'capsule',
    image: {
      file: 'ramipril.jpg',
      author: 'NLM',
      license: 'Public domain',
      source: 'https://commons.wikimedia.org/wiki/File:Ramipril_1.25_MG_Oral_Capsule.jpg',
    },
  },
] as const satisfies readonly Medication[]

export const MEDICATION_IDS = MEDICATIONS.map(({ id }) => id)
