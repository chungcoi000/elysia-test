DROP INDEX "users_name_searchable_idx";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "phone" varchar(20);--> statement-breakpoint
CREATE INDEX "users_name_searchable_idx" ON "users" USING btree (immutable_unaccent(lower("name")));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_phone_unique" UNIQUE("phone");