UPDATE persona
SET name = 'Theresa Berger',
    sex = 'female',
    avatar_model = 'brunette.glb',
    avatar_rig = 'mpfb',
    voice = CASE WHEN voice = 'am_michael' THEN 'af_bella' ELSE voice END,
    triage_note = replace(triage_note, 'Says he is fine.', 'Says she is fine.'),
    teaching_point = replace(teaching_point, 'plays down his symptoms', 'plays down her symptoms'),
    updated_at = datetime('now')
WHERE id = 'thomas-brain'
  AND name = 'Thomas Berger'
  AND sex = 'male'
  AND avatar_model = 'avatarsdk.glb'
  AND avatar_rig = 'avatarsdk';
--> statement-breakpoint
UPDATE persona_vital
SET rationale = 'Nothing in her story points to infection.'
WHERE persona_id = 'thomas-brain'
  AND instrument = 'temp'
  AND rationale = 'Nothing in his story points to infection.'
  AND EXISTS (
    SELECT 1 FROM persona
    WHERE id = 'thomas-brain' AND name = 'Theresa Berger' AND sex = 'female'
      AND avatar_model = 'brunette.glb' AND avatar_rig = 'mpfb'
  );
--> statement-breakpoint
UPDATE persona_checklist_item
SET label = CASE item_id
  WHEN 'head-strike' THEN 'Whether she hit her head and wore a helmet'
  WHEN 'ice' THEN 'Her worries or what she thinks is going on'
END
WHERE persona_id = 'thomas-brain'
  AND (
    (item_id = 'head-strike' AND label = 'Whether he hit his head and wore a helmet')
    OR (item_id = 'ice' AND label = 'His worries or what he thinks is going on')
  )
  AND EXISTS (
    SELECT 1 FROM persona
    WHERE id = 'thomas-brain' AND name = 'Theresa Berger' AND sex = 'female'
      AND avatar_model = 'brunette.glb' AND avatar_rig = 'mpfb'
  );
