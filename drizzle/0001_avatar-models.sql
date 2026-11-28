CREATE TABLE `avatar_model` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`file_name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `avatar_model_file_name_unique` ON `avatar_model` (`file_name`);
--> statement-breakpoint
ALTER TABLE `patient` ADD `avatar_model_id` integer REFERENCES `avatar_model`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX `IDX_patient_avatar_model_id` ON `patient` (`avatar_model_id`);
