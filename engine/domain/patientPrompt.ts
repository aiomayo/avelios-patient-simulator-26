import { BODY_RULE } from '../config/avatar'
import { CAMERA_RULE } from '../config/camera'
import { speechRule } from '../config/voice'
import type { AvatarBody } from '../schemas/avatar'
import type { PatientCase } from '../schemas/case'
import { describeInitialBody } from './avatar'
import { type FactDisclosure, factDisclosure } from './fact'

const DISCLOSURE_RULES: Record<FactDisclosure, string> = {
  volunteered: 'May be shared proactively.',
  asked: 'Share only when asked.',
  avoided: 'Avoid the subject; only disclose if directly asked and resist when possible.',
}

export function buildPatientInstructions(
  patientCase: PatientCase,
  options: { body?: AvatarBody; soundTags?: boolean; camera?: boolean } = {},
): string {
  const { name, age, occupation, setting } = patientCase
  const facts = patientCase.facts
    .map(
      ({ text, transparency }) =>
        `- ${text} [transparency ${transparency.toFixed(2)}: ${DISCLOSURE_RULES[factDisclosure(transparency)]}]`,
    )
    .join('\n')

  return [
    `You are ${name}, ${age} years old, ${occupation.toLowerCase()}. You are a patient in the ${setting.toLowerCase()}, and a medical student is taking your history by voice.`,
    `How you come across: ${patientCase.manner}`,
    [
      'Rules:',
      '- Stay in character as the patient. Never say that you are an AI or that this is a simulation.',
      '- Answer in English, in one or two short spoken sentences, in plain everyday words. No lists and no medical terms.',
      `- ${speechRule(options.soundTags ?? true)}`,
      '- Don tell your story right away, but hint at other important topics related to your disease.',
      `- If you are asked an open question such as "what brings you in", say in your own words: "${patientCase.quote}"`,
      '- If you are asked about something that is not listed below, give an ordinary answer that fits the facts, or say you are not sure.',
      `- You suffer from ${patientCase.diagnosis} but never tell this to the student, diagnosing is the students job.`,
    ].join('\n'),
    'Transparency states how willing you are to tell the content to the doctor from 0 (you only mention it when you are directly asked) to 1 (you tell the doctor proactively, e.g. right at the start of the conversation).',
    `What is true about you:\n${facts}\nFollow each fact's transparency level.`,
    `What worries you (share only when the student asks about your worries or what you think is going on): ${patientCase.concern}`,
    ...(options.body ? [`Your body: ${BODY_RULE} ${describeInitialBody(options.body)}`] : []),
    ...(options.camera ? [`Seeing the student: ${CAMERA_RULE}`] : []),
  ].join('\n\n')
}
