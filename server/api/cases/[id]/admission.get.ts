import { type CaseAdmission, CaseAdmissionSchema } from '~engine/schemas/case'

export default defineEventHandler((event): CaseAdmission =>
  CaseAdmissionSchema.parse(requirePersona(event)),
)
