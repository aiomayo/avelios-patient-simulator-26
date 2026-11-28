CREATE TABLE IF NOT EXISTS `patient_fact` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`patient_id` text NOT NULL,
	`kind` text NOT NULL,
	`content` text NOT NULL,
	`transparency` real NOT NULL,
	`importance` integer NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`patient_id`) REFERENCES `patient`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "CHK_patient_fact_kind" CHECK("patient_fact"."kind" IN ('pre-existing-condition', 'medication', 'information')),
	CONSTRAINT "CHK_patient_fact_transparency" CHECK("patient_fact"."transparency" BETWEEN -1 AND 1),
	CONSTRAINT "CHK_patient_fact_importance" CHECK("patient_fact"."importance" IN (0, 1)),
	CONSTRAINT "CHK_patient_fact_position" CHECK("patient_fact"."position" >= 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `IDX_patient_fact_patient_id` ON `patient_fact` (`patient_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `UQ_patient_fact_position` ON `patient_fact` (`patient_id`,`kind`,`position`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `patient` (
	`id` text PRIMARY KEY NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`age` integer NOT NULL,
	`sex` text NOT NULL,
	`chattiness` real NOT NULL,
	`friendliness` real NOT NULL,
	`pain` real NOT NULL,
	`exaggeration` real NOT NULL,
	`illness` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "CHK_patient_age" CHECK("patient"."age" > 0),
	CONSTRAINT "CHK_patient_sex" CHECK("patient"."sex" IN ('female', 'male')),
	CONSTRAINT "CHK_patient_chattiness" CHECK("patient"."chattiness" BETWEEN -1 AND 1),
	CONSTRAINT "CHK_patient_friendliness" CHECK("patient"."friendliness" BETWEEN -1 AND 1),
	CONSTRAINT "CHK_patient_pain" CHECK("patient"."pain" BETWEEN -1 AND 1),
	CONSTRAINT "CHK_patient_exaggeration" CHECK("patient"."exaggeration" BETWEEN -1 AND 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `IDX_patient_illness` ON `patient` (`illness`);
