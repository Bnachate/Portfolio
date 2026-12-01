/**
 * Content of /ia: how this site was built with an AI assistant. The repository is public, so every
 * statement must stay checkable there: only list skills that were really used on the project.
 */

export const REPO_URL = "https://github.com/Bnachate/Portfolio";

/** True for the project that is this very site (its card links to /ia). */
export const isThisSite = (githubUrl: string | null): boolean =>
  githubUrl?.trim().toLowerCase().replace(/(\.git)?\/*$/, "") === REPO_URL.toLowerCase();

/** `skill`: folder in .claude/skills, null for a command that ships with Claude Code. */
export type AiStep = { need: string; command: string; skill: string | null; text: string };

export const AI_STEPS: AiStep[] = [
  {
    need: "Cadrer et développer",
    command: "/implement-feature",
    skill: "implement-feature",
    text: "Reformule ma demande, me pose une question quand le choix me revient, propose un plan, puis enchaîne les étapes jusqu'à la pull request.",
  },
  {
    need: "Modifier la base",
    command: "/db-change",
    skill: "db-change",
    text: "Modifie le schéma et génère la migration SQL. Un changement qui peut faire perdre des données demande mon accord.",
  },
  {
    need: "Ajouter une API",
    command: "/api-resource",
    skill: "api-resource",
    text: "Crée une ressource selon les conventions du projet : validation des données, contrôle d'accès, routes et tests.",
  },
  {
    need: "Tester",
    command: "/test-usecases",
    skill: "test-usecases",
    text: "Relie chaque cas d'usage à ses tests, puis introduit des bugs volontaires pour vérifier que les tests les détectent.",
  },
  {
    need: "Relire le code",
    command: "/code-review",
    skill: null,
    text: "Cherche les bugs dans les changements. Cette commande est fournie avec Claude Code.",
  },
  {
    need: "Livrer",
    command: "/ship",
    skill: "ship",
    text: "Lance les contrôles, commite sur une branche dédiée et la pousse. Le merge me revient.",
  },
  {
    need: "Vérifier en ligne",
    command: "/smoke-check",
    skill: "smoke-check",
    text: "Contrôle le site en production après un déploiement, sans rien y écrire : pages, sécurité, données personnelles, référencement.",
  },
  {
    need: "Intervenir en production",
    command: "/prod-db",
    skill: "prod-db",
    text: "Prépare les opérations sur les données. C'est moi qui les lance : l'IA n'a pas accès à la base de production.",
  },
];

export const AI_METHOD: string[] = [
  "Depuis novembre 2026, je développe ce site avec Claude Code, l'assistant de développement d'Anthropic, qui a écrit une grande partie du code. Je décide quoi faire, je regarde le résultat, je demande des corrections ou je refuse, et c'est moi qui merge.",
  "Pour que l'IA travaille toujours de la même façon, ses consignes sont dans le dépôt, à côté du code. Ce sont des skills : une commande par type de tâche, avec les étapes à suivre et les limites à respecter.",
];

export const AI_GUARDRAILS: string[] = [
  "Depuis que l'IA y participe, chaque changement passe par une branche et une pull request.",
  "L'intégration continue vérifie le style, les types, les tests, le build et les parcours dans un vrai navigateur.",
  "L'audit d'accessibilité fait partie des tests.",
  "Dans l'historique git, les commits faits avec l'IA la citent comme co-autrice.",
];

export const AI_MISTAKE: string =
  "L'IA se trompe aussi. Elle avait ajouté un cache pour accélérer les pages, et en local un logo que je venais d'ajouter ne s'affichait pas. Je l'ai signalé, elle a trouvé que le cache gardait l'ancienne donnée, l'a corrigé et a ajouté les tests qui manquaient.";
