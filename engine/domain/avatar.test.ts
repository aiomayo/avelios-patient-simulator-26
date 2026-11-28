import { describe, expect, it } from 'vitest'
import { BODY_MOMENT_SECONDS, GAZE_LIMITS } from '~engine/config/avatar'
import {
  chooseFrame,
  avatarCue,
  describeBody,
  gazeToward,
  initialBody,
  moodFromExpression,
  moveBody,
} from '~engine/domain/avatar'
import {
  AVATAR_FACES,
  AVATAR_HANDS,
  AVATAR_MOODS,
  BodyCommandSchema,
  BodyMoveSchema,
} from '~engine/schemas/avatar'

function expression(mood: string) {
  return JSON.stringify({ expression: mood, mood })
}

describe('moodFromExpression', () => {
  it('maps livekit moods onto avatar moods', () => {
    expect(moodFromExpression(expression('anxious'), 'neutral')).toBe('fear')
    expect(moodFromExpression(expression('sad'), 'neutral')).toBe('sad')
    expect(moodFromExpression(expression('angry'), 'neutral')).toBe('angry')
    expect(moodFromExpression(expression('excited'), 'neutral')).toBe('happy')
    expect(moodFromExpression(expression('hopeful'), 'neutral')).toBe('happy')
    expect(moodFromExpression(expression('empathetic'), 'neutral')).toBe('love')
    expect(moodFromExpression(expression('curious'), 'fear')).toBe('neutral')
  })

  it('only ever returns a mood the avatar knows', () => {
    for (const mood of ['anxious', 'sad', 'angry', 'happy', 'playful', 'empathetic', 'curious']) {
      expect(AVATAR_MOODS).toContain(moodFromExpression(expression(mood), 'neutral'))
    }
  })

  it('keeps the fallback for calm, surprised and unknown moods', () => {
    expect(moodFromExpression(expression('calm'), 'fear')).toBe('fear')
    expect(moodFromExpression(expression('surprised'), 'sad')).toBe('sad')
    expect(moodFromExpression(expression('toString'), 'sad')).toBe('sad')
  })

  it('keeps the fallback for missing or malformed input', () => {
    expect(moodFromExpression(undefined, 'fear')).toBe('fear')
    expect(moodFromExpression('', 'fear')).toBe('fear')
    expect(moodFromExpression('not json', 'fear')).toBe('fear')
    expect(moodFromExpression('null', 'fear')).toBe('fear')
    expect(moodFromExpression('{"mood":3}', 'fear')).toBe('fear')
  })
})

describe('avatarCue', () => {
  it('rests while the interview is not live', () => {
    expect(avatarCue({ live: false, patientState: 'speaking', studentSpeaking: true })).toEqual({
      speaking: false,
      attention: 'rest',
    })
  })

  it('faces the student while speaking', () => {
    expect(avatarCue({ live: true, patientState: 'speaking', studentSpeaking: false })).toEqual({
      speaking: true,
      attention: 'student',
    })
  })

  it('looks away while thinking', () => {
    expect(avatarCue({ live: true, patientState: 'thinking', studentSpeaking: true })).toEqual({
      speaking: false,
      attention: 'away',
    })
  })

  it('attends to the student only while they talk', () => {
    expect(
      avatarCue({ live: true, patientState: 'listening', studentSpeaking: true }).attention,
    ).toBe('student')
    expect(
      avatarCue({ live: true, patientState: 'listening', studentSpeaking: false }).attention,
    ).toBe('rest')
  })
})

describe('gazeToward', () => {
  const origin = { x: 100, y: 100 }

  it('looks straight ahead when the pointer is on the origin', () => {
    expect(gazeToward(origin, origin, 300)).toEqual({ yaw: 0, pitch: 0 })
  })

  it('scales with distance inside the reach', () => {
    const gaze = gazeToward(origin, { x: 250, y: 100 }, 300)
    expect(gaze.yaw).toBeCloseTo(GAZE_LIMITS.yaw / 2)
    expect(gaze.pitch).toBeCloseTo(0)
  })

  it('turns left and up for a pointer above and to the left', () => {
    const gaze = gazeToward(origin, { x: 40, y: 40 }, 300)
    expect(gaze.yaw).toBeLessThan(0)
    expect(gaze.pitch).toBeLessThan(0)
  })

  it('clamps to the limits beyond the reach and keeps the direction', () => {
    const gaze = gazeToward(origin, { x: 5000, y: 100 }, 300)
    expect(gaze.yaw).toBeCloseTo(GAZE_LIMITS.yaw)
    const diagonal = gazeToward(origin, { x: 5000, y: 5000 }, 300)
    expect(diagonal.yaw / GAZE_LIMITS.yaw).toBeCloseTo(Math.SQRT1_2)
    expect(diagonal.pitch / GAZE_LIMITS.pitch).toBeCloseTo(Math.SQRT1_2)
  })

  it('looks straight ahead for a reach that is not positive', () => {
    expect(gazeToward(origin, { x: 300, y: 300 }, 0)).toEqual({ yaw: 0, pitch: 0 })
    expect(gazeToward(origin, { x: 300, y: 300 }, Number.NaN)).toEqual({ yaw: 0, pitch: 0 })
  })
})

describe('moveBody', () => {
  const start = initialBody('sad')

  it('starts relaxed with open eyes, facing the student', () => {
    expect(start).toEqual({
      mood: 'sad',
      face: 'relaxed',
      eyes: 'open',
      gaze: 'student',
      hands: 'rest',
    })
  })

  it('keeps the eyes closed until they are opened again', () => {
    const closed = moveBody(start, { eyes: 'closed' })
    expect(closed).toEqual({ body: { ...start, eyes: 'closed' }, moment: null })
    const smiling = moveBody(closed.body, { face: 'smile', hold: true })
    expect(smiling.body.eyes).toBe('closed')
    expect(moveBody(smiling.body, { eyes: 'open' }).body.eyes).toBe('open')
  })

  it('holds a face, gaze and hands only when asked to', () => {
    const held = moveBody(start, { face: 'smile', gaze: 'up', hands: 'show', hold: true })
    expect(held).toEqual({
      body: { ...start, face: 'smile', gaze: 'up', hands: 'show' },
      moment: null,
    })
  })

  it('plays unheld parts briefly and relaxes the held ones', () => {
    const held = moveBody(start, { face: 'frown', hands: 'show', hold: true }).body
    const brief = moveBody(held, { face: 'smile', gaze: 'left', hands: 'thumbs_up' })
    expect(brief.body).toEqual({ ...start, face: 'relaxed', hands: 'rest' })
    expect(brief.moment).toEqual({
      face: 'smile',
      gaze: 'left',
      hands: 'thumbs_up',
      seconds: BODY_MOMENT_SECONDS,
    })
  })

  it('never holds a laugh, a wink, an eye roll, a wave or a nod', () => {
    const move = moveBody(start, { face: 'laugh', hands: 'wave', head: 'nod', hold: true })
    expect(move.body).toEqual(start)
    expect(move.moment).toMatchObject({ face: 'laugh', hands: 'wave', head: 'nod' })
    for (const face of ['wink', 'eye_roll'] as const) {
      expect(moveBody(start, { face, hold: true }).moment?.face).toBe(face)
    }
  })

  it('releases held states with relaxed, rest and student', () => {
    const held = moveBody(start, { face: 'grin', gaze: 'down', hands: 'pray', hold: true }).body
    const released = moveBody(held, { face: 'relaxed', gaze: 'student', hands: 'rest' })
    expect(released).toEqual({ body: start, moment: null })
  })

  it('changes the mood and leaves the rest alone', () => {
    const held = moveBody(start, { hands: 'show', hold: true }).body
    expect(moveBody(held, { mood: 'happy' }).body).toEqual({ ...held, mood: 'happy' })
    expect(moveBody(held, {})).toEqual({ body: held, moment: null })
  })

  it('produces moves the frontend schema accepts', () => {
    for (const face of AVATAR_FACES) {
      for (const hands of AVATAR_HANDS) {
        for (const hold of [true, false]) {
          const move = moveBody(start, { face, hands, head: 'shake', gaze: 'right', hold })
          expect(BodyMoveSchema.safeParse(move).success).toBe(true)
        }
      }
    }
  })
})

describe('BodyCommandSchema', () => {
  it('accepts partial commands and rejects unknown values', () => {
    expect(BodyCommandSchema.safeParse({ eyes: 'closed' }).success).toBe(true)
    expect(BodyCommandSchema.safeParse({}).success).toBe(true)
    expect(BodyCommandSchema.safeParse({ hands: 'juggle' }).success).toBe(false)
    expect(BodyCommandSchema.safeParse({ hold: 'yes' }).success).toBe(false)
  })
})

describe('describeBody', () => {
  it('states every part of the current body', () => {
    const { body } = moveBody(initialBody('sad'), { eyes: 'closed' })
    expect(describeBody(body)).toBe(
      'Done. Your body now: mood sad; face relaxed; eyes closed; looking at the student; hands resting.',
    )
  })

  it('mentions what happens only briefly', () => {
    const move = moveBody(initialBody('neutral'), { face: 'laugh', head: 'nod' })
    const text = describeBody(move.body, move.moment)
    expect(text).toContain('face relaxed')
    expect(text).toContain(
      `For about ${BODY_MOMENT_SECONDS} seconds you are also laughing, nodding`,
    )
  })

  it('describes held hands and gaze', () => {
    const move = moveBody(initialBody('fear'), { gaze: 'up', hands: 'show', hold: true })
    const text = describeBody(move.body, move.moment)
    expect(text).toContain('looking up')
    expect(text).toContain('both hands held up')
    expect(text).not.toContain('seconds')
  })
})

describe('chooseFrame', () => {
  const still = { hands: 'rest', face: 'relaxed', eyes: 'open' } as const

  it('frames head and shoulders when nothing needs more room', () => {
    expect(chooseFrame(still)).toBe('bust')
  })

  it('pulls back for gestures that need the hands in view', () => {
    expect(chooseFrame({ ...still, hands: 'raise' })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'show' })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'shrug' })).toBe('waist')
  })

  it('lets hands win over a close-up of the face', () => {
    expect(chooseFrame({ hands: 'thumbs_up', face: 'wink', eyes: 'closed' })).toBe('chest')
  })

  it('moves in for closed eyes and small facial gestures', () => {
    expect(chooseFrame({ ...still, eyes: 'closed' })).toBe('face')
    expect(chooseFrame({ ...still, face: 'wink' })).toBe('face')
    expect(chooseFrame({ ...still, face: 'smile' })).toBe('bust')
  })
})
