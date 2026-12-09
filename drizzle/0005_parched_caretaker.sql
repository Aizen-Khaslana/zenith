ALTER TABLE `users` ADD `ai_consent` text;--> statement-breakpoint
ALTER TABLE `ai_feedbacks` ADD `input_hash` text;--> statement-breakpoint
ALTER TABLE `ai_feedbacks` ADD `updated_at` integer;