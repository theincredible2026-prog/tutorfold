CREATE TABLE `access` (
	`visitor` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `accounts` (
	`username` text PRIMARY KEY NOT NULL,
	`digest` text NOT NULL,
	`temporary` integer NOT NULL,
	`failures` integer DEFAULT 0 NOT NULL,
	`until_time` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `operator` (
	`id` integer PRIMARY KEY NOT NULL,
	`visitor` text NOT NULL
);
