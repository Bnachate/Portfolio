CREATE TABLE "ai_skills" (
	"id" serial PRIMARY KEY NOT NULL,
	"ai_id" integer NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"skill" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"url" text
);
--> statement-breakpoint
CREATE TABLE "project_ai" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"intro" text,
	"method" text,
	"guardrails" text,
	"mistake" text,
	"guidelines_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_ai_project_id_unique" UNIQUE("project_id")
);
--> statement-breakpoint
ALTER TABLE "ai_skills" ADD CONSTRAINT "ai_skills_ai_id_project_ai_id_fk" FOREIGN KEY ("ai_id") REFERENCES "public"."project_ai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_ai" ADD CONSTRAINT "project_ai_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_skills_ai_id_idx" ON "ai_skills" USING btree ("ai_id");--> statement-breakpoint
-- Data: the section published so far from the code goes to the project of this repository (the project
-- whose GitHub URL it is, whatever the case or the ending), published as is.
INSERT INTO "project_ai" ("project_id", "published", "intro", "method", "guardrails", "mistake", "guidelines_url")
SELECT "id", true, 'Ma façon de travailler avec l''IA sur ce projet, que ce soit au niveau du workflow ou technique.',
'Depuis novembre 2026, je développe ce site avec Claude Code, l''assistant de développement d''Anthropic, qui a écrit une grande partie du code. Restant maître de mes choix, je décide de ce qu''il faut faire, je regarde le résultat et je sais demander une correction ou refuser une proposition. C''est également moi qui merge.

Une bonne circulation de l''information est importante, y compris avec une IA. Ses consignes sont donc dans le dépôt, à côté du code, sous forme de skills : une commande par type de tâche, avec les étapes à suivre et les limites à respecter.

Je discute souvent avec elle. Elle me pose ses questions, et je lui demande des explications sur ce que je ne connais pas encore avant d''adopter une nouvelle pratique.',
'- Depuis que l''IA participe au projet, chaque changement passe par une branche et une pull request.
- L''intégration continue vérifie le style, les types, les tests, le build et les parcours dans un vrai navigateur.
- L''audit d''accessibilité fait partie des tests.
- Dans l''historique git, les commits faits avec l''IA la citent comme co-autrice.',
'L''IA se trompe aussi, et il faut savoir le remarquer. Elle avait ajouté un cache pour accélérer les pages et, en local, un logo que je venais de lui fournir ne s''affichait pas. Ne restant pas avec ce blocage, je le lui ai signalé : elle a trouvé que le cache gardait l''ancienne donnée, l''a corrigé et a ajouté les tests qui manquaient.',
'https://github.com/Bnachate/Portfolio/blob/main/CLAUDE.md'
FROM "projects"
WHERE regexp_replace(lower(trim("github_url")), '(\.git)?/*$', '') = 'https://github.com/bnachate/portfolio';
--> statement-breakpoint
INSERT INTO "ai_skills" ("ai_id", "position", "skill", "title", "description", "url")
SELECT "project_ai"."id", "s"."position", "s"."skill", "s"."title", "s"."description", "s"."url"
FROM "project_ai" CROSS JOIN (VALUES
  (0, '/implement-feature', 'Cadrer et développer', 'L''IA reformule ma demande, m''interroge quand le choix me revient et propose un plan, puis enchaîne les étapes jusqu''à la pull request.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/implement-feature/SKILL.md'),
  (1, '/db-change', 'Modifier la base', 'Elle modifie le schéma et génère la migration SQL. Si des données peuvent être perdues, elle me demande mon accord.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/db-change/SKILL.md'),
  (2, '/api-resource', 'Ajouter une API', 'Elle crée une ressource dans le respect des conventions du projet : validation des données, contrôle d''accès, routes et tests.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/api-resource/SKILL.md'),
  (3, '/test-usecases', 'Tester', 'Elle relie chaque cas d''usage à ses tests, puis introduit des bugs volontaires pour s''assurer que les tests les détectent.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/test-usecases/SKILL.md'),
  (4, '/code-review', 'Relire le code', 'Elle cherche les bugs dans les changements. Cette commande est fournie avec Claude Code.', NULL),
  (5, '/ship', 'Livrer', 'Elle lance les contrôles, commite sur une branche dédiée et la pousse. Le merge me revient.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/ship/SKILL.md'),
  (6, '/smoke-check', 'Vérifier en ligne', 'Après un déploiement, elle contrôle le site en production sans rien y écrire : pages, sécurité, données personnelles et référencement.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/smoke-check/SKILL.md'),
  (7, '/prod-db', 'Intervenir en production', 'Elle prépare les opérations sur les données et c''est moi qui les lance, car elle n''a pas accès à la base de production.', 'https://github.com/Bnachate/Portfolio/blob/main/.claude/skills/prod-db/SKILL.md')
) AS "s" ("position", "skill", "title", "description", "url");
