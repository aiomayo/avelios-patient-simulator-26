ALTER TABLE `persona_line` ADD `show_in_interview` integer DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE `persona_line`
SET `show_in_interview` = 1
WHERE `kind` = 'fact' AND `position` = (
  SELECT min(existing.`position`)
  FROM `persona_line` AS existing
  JOIN `persona` AS p ON p.`id` = existing.`persona_id`
  WHERE existing.`persona_id` = `persona_line`.`persona_id`
    AND existing.`kind` = 'fact'
    AND trim(existing.`text`) = nullif(trim(p.`chart_history`), '')
);
--> statement-breakpoint
INSERT INTO `persona_line` (`persona_id`, `kind`, `position`, `text`, `show_in_interview`)
SELECT p.`id`, 'fact', coalesce((
  SELECT max(existing.`position`) + 1
  FROM `persona_line` AS existing
  WHERE existing.`persona_id` = p.`id` AND existing.`kind` = 'fact'
), 0), trim(p.`chart_history`), 1
FROM `persona` AS p
WHERE nullif(trim(p.`chart_history`), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM `persona_line` AS existing
    WHERE existing.`persona_id` = p.`id` AND existing.`kind` = 'fact'
      AND existing.`show_in_interview` = 1
  );
--> statement-breakpoint
ALTER TABLE `persona` DROP COLUMN `chart_history`;
