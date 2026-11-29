CREATE TABLE `persona_checklist_item` (
	`persona_id` text NOT NULL,
	`position` integer NOT NULL,
	`item_id` text NOT NULL,
	`category` text NOT NULL,
	`label` text NOT NULL,
	PRIMARY KEY(`persona_id`, `position`),
	FOREIGN KEY (`persona_id`) REFERENCES `persona`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "persona_checklist_item_category" CHECK("persona_checklist_item"."category" IN ('rapport', 'complaint', 'red-flags', 'background', 'perspective'))
);
--> statement-breakpoint
CREATE TABLE `persona_line` (
	`persona_id` text NOT NULL,
	`kind` text NOT NULL,
	`position` integer NOT NULL,
	`text` text NOT NULL,
	`transparency` real DEFAULT 1 NOT NULL,
	PRIMARY KEY(`persona_id`, `kind`, `position`),
	FOREIGN KEY (`persona_id`) REFERENCES `persona`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "persona_line_kind" CHECK("persona_line"."kind" IN ('fact', 'differential', 'vocabulary'))
);
--> statement-breakpoint
CREATE TABLE `persona_vital` (
	`persona_id` text NOT NULL,
	`position` integer NOT NULL,
	`instrument` text NOT NULL,
	`label` text NOT NULL,
	`value` text NOT NULL,
	`unit` text NOT NULL,
	`indicated` integer NOT NULL,
	`rationale` text NOT NULL,
	PRIMARY KEY(`persona_id`, `position`),
	FOREIGN KEY (`persona_id`) REFERENCES `persona`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "persona_vital_instrument" CHECK("persona_vital"."instrument" IN ('pulse', 'bp', 'spo2', 'temp'))
);
--> statement-breakpoint
CREATE TABLE `persona` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`age` integer NOT NULL,
	`sex` text NOT NULL,
	`occupation` text NOT NULL,
	`setting` text NOT NULL,
	`difficulty` text NOT NULL,
	`minutes` integer NOT NULL,
	`avatar_model` text NOT NULL,
	`avatar_rig` text NOT NULL,
	`avatar_mood` text NOT NULL,
	`complaint` text NOT NULL,
	`quote` text NOT NULL,
	`triage_note` text NOT NULL,
	`greeting` text NOT NULL,
	`manner` text NOT NULL,
	`concern` text NOT NULL,
	`diagnosis` text NOT NULL,
	`teaching_point` text NOT NULL,
	`voice` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "persona_age" CHECK("persona"."age" > 0),
	CONSTRAINT "persona_minutes" CHECK("persona"."minutes" > 0),
	CONSTRAINT "persona_sex" CHECK("persona"."sex" IN ('female', 'male')),
	CONSTRAINT "persona_difficulty" CHECK("persona"."difficulty" IN ('foundation', 'intermediate', 'advanced')),
	CONSTRAINT "persona_avatar_rig" CHECK("persona"."avatar_rig" IN ('avaturn', 'avatarsdk', 'mpfb')),
	CONSTRAINT "persona_avatar_mood" CHECK("persona"."avatar_mood" IN ('neutral', 'happy', 'angry', 'sad', 'fear', 'disgust', 'love', 'sleep'))
);
