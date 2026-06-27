CREATE TABLE IF NOT EXISTS "app_data" (
  "id" text PRIMARY KEY NOT NULL,
  "data" jsonb NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
