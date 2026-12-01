ALTER TABLE `batch_analytics` ADD `is_saldo_sekarat` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `batch_analytics` ADD `sekarat_reason` text;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`batch_id` text NOT NULL,
	`row_number` integer NOT NULL,
	`trx_date` text NOT NULL,
	`label` text NOT NULL,
	`amount` integer NOT NULL,
	`type` text NOT NULL,
	`expense_tier` text,
	`income_source` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "transactions_amount_chk" CHECK("__new_transactions"."amount" > 0),
	CONSTRAINT "transactions_type_chk" CHECK("__new_transactions"."type" IN ('PEMASUKAN','PENGELUARAN')),
	CONSTRAINT "transactions_tier_chk" CHECK("__new_transactions"."expense_tier" IS NULL OR "__new_transactions"."expense_tier" IN ('PRIMER','SEKUNDER','TERSIER')),
	CONSTRAINT "transactions_tier_presence_chk" CHECK(("__new_transactions"."type" = 'PENGELUARAN') = ("__new_transactions"."expense_tier" IS NOT NULL)),
	CONSTRAINT "transactions_income_source_chk" CHECK("__new_transactions"."income_source" IS NULL OR "__new_transactions"."income_source" IN ('INTERNAL','EKSTERNAL')),
	CONSTRAINT "transactions_income_source_presence_chk" CHECK("__new_transactions"."type" = 'PEMASUKAN' OR "__new_transactions"."income_source" IS NULL)
);
--> statement-breakpoint
INSERT INTO `__new_transactions`("id", "batch_id", "row_number", "trx_date", "label", "amount", "type", "expense_tier", "income_source", "created_at") SELECT "id", "batch_id", "row_number", "trx_date", "label", "amount", "type", "expense_tier", NULL, "created_at" FROM `transactions`;--> statement-breakpoint
DROP TABLE `transactions`;--> statement-breakpoint
ALTER TABLE `__new_transactions` RENAME TO `transactions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_batch_row_uq` ON `transactions` (`batch_id`,`row_number`);--> statement-breakpoint
CREATE INDEX `transactions_batch_date_idx` ON `transactions` (`batch_id`,`trx_date`);