CREATE TABLE `medication` (
	`id` text PRIMARY KEY NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`drug_class` text NOT NULL,
	`form` text NOT NULL,
	`image_file` text,
	`image_author` text,
	`image_license` text,
	`image_source` text,
	CONSTRAINT "medication_form" CHECK("medication"."form" IN ('tablet', 'capsule', 'injection', 'infusion', 'inhaler', 'spray', 'powder'))
);
--> statement-breakpoint
CREATE TABLE `persona_medication` (
	`persona_id` text NOT NULL,
	`medication_id` text NOT NULL,
	`position` integer NOT NULL,
	`role` text NOT NULL,
	`rationale` text NOT NULL,
	PRIMARY KEY(`persona_id`, `medication_id`),
	FOREIGN KEY (`persona_id`) REFERENCES `persona`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`medication_id`) REFERENCES `medication`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "persona_medication_role" CHECK("persona_medication"."role" IN ('indicated', 'avoid'))
);
