import { EntitySchema } from 'typeorm'

export type PatientSex = 'female' | 'male'

export interface Patient {
  id: string
  firstName: string
  lastName: string
  age: number
  sex: PatientSex
  chattiness: number
  friendliness: number
  pain: number
  exaggeration: number
  illness: string
  createdAt: Date
  updatedAt: Date
}

export const PatientEntity = new EntitySchema<Patient>({
  name: 'Patient',
  tableName: 'patient',
  columns: {
    id: { type: 'varchar', primary: true },
    firstName: { name: 'first_name', type: 'varchar' },
    lastName: { name: 'last_name', type: 'varchar' },
    age: { type: 'integer' },
    sex: { type: 'varchar' },
    chattiness: { type: 'real' },
    friendliness: { type: 'real' },
    pain: { type: 'real' },
    exaggeration: { type: 'real' },
    illness: { type: 'varchar' },
    createdAt: { name: 'created_at', type: 'datetime', createDate: true },
    updatedAt: { name: 'updated_at', type: 'datetime', updateDate: true },
  },
  indices: [{ name: 'IDX_patient_illness', columns: ['illness'] }],
})
