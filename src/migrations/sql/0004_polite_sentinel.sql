CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
    SELECT unaccent($1)
  $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION users_name_searchable(u users) RETURNS text
  LANGUAGE sql STABLE AS $$
    SELECT immutable_unaccent(lower(u.name))
  $$;
--> statement-breakpoint
CREATE INDEX "users_name_searchable_idx" ON "users" USING btree (immutable_unaccent(lower("name")));