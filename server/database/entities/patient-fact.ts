import { EntitySchema } from 'typeorm'

export const PATIENT_FACT_KINDS = ['pre-existing-condition', 'medication', 'information'] as const

export type PatientFactKind = (typeof PATIENT_FACT_KINDS)[number]

export interface PatientFact {
  id: number
  patientId: string
  kind: PatientFactKind
  content: string
  transparency: number
  importance: number
  position: number
}

export const PatientFactEntity = new EntitySchema<PatientFact>({
  name: 'PatientFact',
  tableName: 'patient_fact',
  columns: {
    id: { type: 'integer', primary: true, generated: 'increment' },
    patientId: { name: 'patient_id', type: 'varchar' },
    kind: { type: 'varchar' },
    content: { type: 'text' },
    transparency: { type: 'real' },
    importance: { type: 'integer' },
    position: { type: 'integer' },
  },
  indices: [{ name: 'IDX_patient_fact_patient_id', columns: ['patientId'] }],
  uniques: [{ name: 'UQ_patient_fact_position', columns: ['patientId', 'kind', 'position'] }],
})
