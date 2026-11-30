-- Data: the logo of Octelio Conseil, served by this site. A logo already set in the admin is left as is.
UPDATE "companies" SET "logo_url" = '/logos/octelio-conseil.png', "updated_at" = now() WHERE lower("name") = 'octelio conseil' AND "logo_url" IS NULL;
