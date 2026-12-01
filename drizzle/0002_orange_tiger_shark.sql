PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_batch_analytics` (
	`batch_id` text PRIMARY KEY NOT NULL,
	`total_income` integer NOT NULL,
	`total_expense` integer NOT NULL,
	`expense_primer` integer NOT NULL,
	`expense_sekunder` integer NOT NULL,
	`expense_tersier` integer NOT NULL,
	`current_balance` integer NOT NULL,
	`ncf_ratio` real,
	`health_status` text NOT NULL,
	`ratio_primer` real,
	`ratio_sekunder` real,
	`ratio_tersier` real,
	`burn_rate` real NOT NULL,
	`runway_status` text NOT NULL,
	`runway_days` real,
	`regression_status` text NOT NULL,
	`slope_m` real,
	`intercept_c` real,
	`depletion_date` text,
	`is_saldo_sekarat` integer DEFAULT false NOT NULL,
	`sekarat_reason` text,
	FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "batch_analytics_total_chk" CHECK("__new_batch_analytics"."total_expense" = "__new_batch_analytics"."expense_primer" + "__new_batch_analytics"."expense_sekunder" + "__new_batch_analytics"."expense_tersier"),
	CONSTRAINT "batch_analytics_health_chk" CHECK("__new_batch_analytics"."health_status" IN ('HEALTHY','CAUTION','CRITICAL'))
);
--> statement-breakpoint
INSERT INTO `__new_batch_analytics`("batch_id", "total_income", "total_expense", "expense_primer", "expense_sekunder", "expense_tersier", "current_balance", "ncf_ratio", "health_status", "ratio_primer", "ratio_sekunder", "ratio_tersier", "burn_rate", "runway_status", "runway_days", "regression_status", "slope_m", "intercept_c", "depletion_date", "is_saldo_sekarat", "sekarat_reason") SELECT "batch_id", "total_income", "total_expense", "expense_primer", "expense_sekunder", "expense_tersier", "current_balance", "ncf_ratio", CASE "health_status" WHEN 'SEHAT' THEN 'HEALTHY' WHEN 'RAWAN' THEN 'CAUTION' WHEN 'KRITIS' THEN 'CRITICAL' ELSE "health_status" END, "ratio_primer", "ratio_sekunder", "ratio_tersier", "burn_rate", "runway_status", "runway_days", "regression_status", "slope_m", "intercept_c", "depletion_date", "is_saldo_sekarat", "sekarat_reason" FROM `batch_analytics`;--> statement-breakpoint
DROP TABLE `batch_analytics`;--> statement-breakpoint
ALTER TABLE `__new_batch_analytics` RENAME TO `batch_analytics`;--> statement-breakpoint
PRAGMA foreign_keys=ON;