ALTER TABLE `persona_checklist_item` ADD `show_in_interview` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `persona_line` DROP COLUMN `show_in_interview`;