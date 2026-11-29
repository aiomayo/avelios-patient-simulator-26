import { toCaseAdmission } from '~engine/domain/case'

export default defineEventHandler((event) => toCaseAdmission(requirePersona(event)))
