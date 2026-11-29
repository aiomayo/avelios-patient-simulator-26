CREATE TABLE `interview_session` (
	`id` text PRIMARY KEY NOT NULL,
	`case_id` text NOT NULL,
	`patient` text NOT NULL,
	`entries` text NOT NULL,
	`readings` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`answer` text,
	`diagnosis_review` text,
	`vitals_review` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "interview_session_duration" CHECK("interview_session"."duration_ms" >= 0)
);
--> statement-breakpoint
CREATE INDEX `interview_session_created_at` ON `interview_session` (`created_at`);