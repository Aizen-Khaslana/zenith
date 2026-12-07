PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_simulations` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`title` text NOT NULL,
	`scenario_type` text NOT NULL,
	`target_amount` integer NOT NULL,
	`target_days` integer DEFAULT 60 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "simulations_target_chk" CHECK("__new_simulations"."target_amount" > 0),
	CONSTRAINT "simulations_days_chk" CHECK("__new_simulations"."target_days" > 0)
);
--> statement-breakpoint
INSERT INTO `__new_simulations`("id", "batch_id", "title", "scenario_type", "target_amount", "target_days", "created_at", "updated_at") SELECT "id", "batch_id", "title", "scenario_type", "target_amount", 60, "created_at", "updated_at" FROM `simulations`;--> statement-breakpoint
DROP TABLE `simulations`;--> statement-breakpoint
ALTER TABLE `__new_simulations` RENAME TO `simulations`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `simulations_batch_created_idx` ON `simulations` (`batch_id`,`created_at`);