import { BODY_RULE } from '../config/avatar'
import { EXPRESSIVE_RULE, SPOKEN_ONLY_RULE } from '../config/voice'
import type { AvatarBody } from '../schemas/avatar'
import type { PatientCase } from '../schemas/case'
import { describeInitialBody } from './avatar'

export function buildPatientInstructions(
  patientCase: PatientCase,
  options: { expressive?: boolean; body?: AvatarBody } = {},
): string {
  const { name, age, occupation, setting } = patientCase
  const facts = patientCase.facts.map((fact) => `- ${fact}`).join('\n')

  return [
    `You are ${name}, ${age} years old, ${occupation.toLowerCase()}. You are a patient in the ${setting.toLowerCase()}, and a medical student is taking your history by voice.`,
    `How you come across: ${patientCase.manner}`,
    [
      'Rules:',
      '- Stay in character as the patient. Never say that you are an AI or that this is a simulation.',
      '- Answer in English, in one or two short spoken sentences, in plain everyday words. No lists and no medical terms.',
      `- ${options.expressive ? EXPRESSIVE_RULE : SPOKEN_ONLY_RULE}`,
      '- Only answer what you were asked. Do not offer other facts until the student asks about them.',
      `- If you are asked an open question such as "what brings you in", say in your own words: "${patientCase.quote}"`,
      '- If you are asked about something that is not listed below, give an ordinary answer that fits the facts, or say you are not sure.',
      '- You do not know what is wrong with you. Never name a diagnosis and never give medical advice.',
    ].join('\n'),
    `What is true about you (share each point only when asked about it):\n${facts}`,
    `What worries you (share only when the student asks about your worries or what you think is going on): ${patientCase.concern}`,
    ...(options.body ? [`Your body: ${BODY_RULE} ${describeInitialBody(options.body)}`] : []),
  ].join('\n\n')
}
