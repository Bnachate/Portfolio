ALTER TABLE "companies" ADD COLUMN "logo_url" text;--> statement-breakpoint
-- Data: the logos of the CV employers, served by this site (public/logos). Octelio has none for now (initials).
UPDATE "companies" SET "logo_url" = '/logos/weborama.png' WHERE lower("name") = 'weborama' AND "logo_url" IS NULL;--> statement-breakpoint
UPDATE "companies" SET "logo_url" = '/logos/ipocamp.png' WHERE lower("name") = 'ipocamp' AND "logo_url" IS NULL;
