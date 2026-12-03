---
name: case-study
description: Write the case study of one portfolio project with Brahim - ask short questions to gather the real facts, draft the six case-study fields in French in his voice, pass them through humanizer, and give a block to paste into the admin project modal. Use when Brahim types /case-study or asks to write a project's case study.
disable-model-invocation: true
---

# Case study

A case study is read by recruiters on `/projets/[id]`. It must be true, concrete and sound like Brahim, because it represents him in his job search. One project per run.

## 1. Pick the project

Ask which project (name it as it appears in the admin, "Projets" tab). Read what the repo already knows about it if it is this Portfolio (README, CLAUDE.md, git log) so your questions skip what you already know.

## 2. Gather facts (short questions, a few at a time)

Ask in French, 2 or 3 questions per message, and wait for the answers:

- Personal project, freelance, or company project? Alone or in a team (who)?
- Which part did he own: front, back, full-stack, design?
- Why the project existed: the problem, who it was for.
- What he built, concretely: features, technical choices, hard parts he solved.
- Results: users, speed, quality, what he learned. Only numbers he gives you.

Never invent a number, a client, a team size or a result. If a field has no real content, leave it empty and say so: the site simply hides empty fields.

## 3. Draft the fields

The admin modal has these fields (limits come from `server/validation.ts`):

| Admin label | Field | Limit | Form |
|---|---|---|---|
| Type | `kind` | 100 chars | short label, ex. "Projet personnel" |
| Périmètre | `scope` | 100 chars | ex. "Full-stack" |
| Rôle | `role` | 200 chars | ex. "Conception et développement" |
| Contexte | `context` | 5000 chars | 1 or 2 short paragraphs |
| Ce que j'ai fait | `achievements` | 5000 chars | one achievement per line, no bullet character |
| Résultats | `results` | 5000 chars | 1 short paragraph |

Write in French, in Brahim's voice:
- first person, direct and positive, rather long sentences that put qualities forward;
- words that sound like him: dynamique, force de proposition, porter un projet, sens de l'adaptation, esprit d'équipe, bonne relation professionnelle, humble, capable de me remettre en question;
- qualities shown through concrete actions and technologies, not just claimed.

Keep each text short: a recruiter skims.

## 4. Humanize

Run the `humanizer` skill on `context`, `achievements` and `results` so they do not sound AI-written, without changing the facts.

## 5. Deliver

Give one block per field, labelled with the admin label, ready to copy into the project modal (Admin > Projets > edit the project). Check every field is within its limit. Ask Brahim to correct anything inaccurate before he pastes.

At the end, list which projects still have no case study. When all are filled, remind him that the pages appear only once `CASE_STUDIES_ENABLED` is set to `true` in `app/config/content.ts` (a code change on its own branch, then ship).
