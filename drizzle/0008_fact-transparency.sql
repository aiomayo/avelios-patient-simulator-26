ALTER TABLE `persona_line` ADD `transparency` real;
--> statement-breakpoint
UPDATE `persona_line` SET `transparency` = 0.5 WHERE `kind` = 'fact';
