/**
 * AI section of the portfolio project on /projets: how this site was built with an AI assistant, in the owner's own way of writing.
 * The repository is public, so every statement must stay checkable there: only list skills that
 * were really used on the project.
 */

export const REPO_URL = "https://github.com/Bnachate/Portfolio";

/** True for the project that is this very site (its card shows the AI section). */
export const isThisSite = (githubUrl: string | null): boolean =>
  githubUrl?.trim().toLowerCase().replace(/(\.git)?\/*$/, "") === REPO_URL.toLowerCase();

/** Anchor of the section: /ia, where it was first published, redirects there (next.config.ts). */
export const AI_SECTION_ID = "travailler-avec-l-ia";

export const AI_LEAD: string = "Ma façon de travailler avec l'IA sur ce projet, que ce soit au niveau du workflow ou technique.";

/** `skill`: folder in .claude/skills, null for a command that ships with Claude Code. */
export type AiStep = { need: string; command: string; skill: string | null; text: string };

export const AI_STEPS: AiStep[] = [
  {
    need: "Cadrer et développer",
    command: "/implement-feature",
    skill: "implement-feature",
    text: "L'IA reformule ma demande, m'interroge quand le choix me revient et propose un plan, puis enchaîne les étapes jusqu'à la pull request.",
  },
  {
    need: "Modifier la base",
    command: "/db-change",
    skill: "db-change",
    text: "Elle modifie le schéma et génère la migration SQL. Si des données peuvent être perdues, elle me demande mon accord.",
  },
  {
    need: "Ajouter une API",
    command: "/api-resource",
    skill: "api-resource",
    text: "Elle crée une ressource dans le respect des conventions du projet : validation des données, contrôle d'accès, routes et tests.",
  },
  {
    need: "Tester",
    command: "/test-usecases",
    skill: "test-usecases",
    text: "Elle relie chaque cas d'usage à ses tests, puis introduit des bugs volontaires pour s'assurer que les tests les détectent.",
  },
  {
    need: "Relire le code",
    command: "/code-review",
    skill: null,
    text: "Elle cherche les bugs dans les changements. Cette commande est fournie avec Claude Code.",
  },
  {
    need: "Livrer",
    command: "/ship",
    skill: "ship",
    text: "Elle lance les contrôles, commite sur une branche dédiée et la pousse. Le merge me revient.",
  },
  {
    need: "Vérifier en ligne",
    command: "/smoke-check",
    skill: "smoke-check",
    text: "Après un déploiement, elle contrôle le site en production sans rien y écrire : pages, sécurité, données personnelles et référencement.",
  },
  {
    need: "Intervenir en production",
    command: "/prod-db",
    skill: "prod-db",
    text: "Elle prépare les opérations sur les données et c'est moi qui les lance, car elle n'a pas accès à la base de production.",
  },
];

export const AI_METHOD: string[] = [
  "Depuis novembre 2026, je développe ce site avec Claude Code, l'assistant de développement d'Anthropic, qui a écrit une grande partie du code. Restant maître de mes choix, je décide de ce qu'il faut faire, je regarde le résultat et je sais demander une correction ou refuser une proposition. C'est également moi qui merge.",
  "Une bonne circulation de l'information est importante, y compris avec une IA. Ses consignes sont donc dans le dépôt, à côté du code, sous forme de skills : une commande par type de tâche, avec les étapes à suivre et les limites à respecter.",
  "Je discute souvent avec elle. Elle me pose ses questions, et je lui demande des explications sur ce que je ne connais pas encore avant d'adopter une nouvelle pratique.",
];

export const AI_GUARDRAILS: string[] = [
  "Depuis que l'IA participe au projet, chaque changement passe par une branche et une pull request.",
  "L'intégration continue vérifie le style, les types, les tests, le build et les parcours dans un vrai navigateur.",
  "L'audit d'accessibilité fait partie des tests.",
  "Dans l'historique git, les commits faits avec l'IA la citent comme co-autrice.",
];

export const AI_MISTAKE: string =
  "L'IA se trompe aussi, et il faut savoir le remarquer. Elle avait ajouté un cache pour accélérer les pages et, en local, un logo que je venais de lui fournir ne s'affichait pas. Ne restant pas avec ce blocage, je le lui ai signalé : elle a trouvé que le cache gardait l'ancienne donnée, l'a corrigé et a ajouté les tests qui manquaient.";
