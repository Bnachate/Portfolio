import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { db, type Executor, type Transaction } from '../db';
import { onlyRow } from '../db/rows';
import { aiSkills, projectAi, projects } from '../db/schema';
import { HttpError } from '../http';
import type { saveProjectAiSchema } from '../validation';
import { assertUnchanged } from './concurrency';

/** A command or skill used with the AI on a project. */
export type AiSkillDTO = { skill: string; title: string; description: string; url: string | null };

/** How a project was built with AI: at most one per project, shown on its card once published. */
export type ProjectAiDTO = {
  projectId: number;
  published: boolean;
  intro: string | null;
  method: string | null;
  guardrails: string | null;
  mistake: string | null;
  guidelinesUrl: string | null;
  /** In display order */
  skills: AiSkillDTO[];
  /** Version of the section (ISO date): sent back by the edit form as `expectedUpdatedAt` */
  updatedAt: string;
};

type AiRow = typeof projectAi.$inferSelect;
type SkillRow = { aiId: number } & AiSkillDTO;

async function withSkills(tx: Executor, rows: AiRow[]): Promise<ProjectAiDTO[]> {
  if (rows.length === 0) return [];
  const skills = await tx
    .select({ aiId: aiSkills.aiId, skill: aiSkills.skill, title: aiSkills.title, description: aiSkills.description, url: aiSkills.url })
    .from(aiSkills)
    .orderBy(asc(aiSkills.position), asc(aiSkills.id));
  return rows.map(({ id, projectId, published, intro, method, guardrails, mistake, guidelinesUrl, updatedAt }: AiRow) => ({
    projectId,
    published,
    intro,
    method,
    guardrails,
    mistake,
    guidelinesUrl,
    skills: skills
      .filter((row: SkillRow) => row.aiId === id)
      .map(({ skill, title, description, url }: SkillRow) => ({ skill, title, description, url })),
    updatedAt: updatedAt.toISOString(),
  }));
}

/** Sections visitors may see. Drafts never leave the server, except for the admin. */
export async function listPublishedAi(): Promise<ProjectAiDTO[]> {
  return withSkills(db, await db.select().from(projectAi).where(eq(projectAi.published, true)));
}

async function findAi(tx: Executor, projectId: number): Promise<ProjectAiDTO | null> {
  const [ai] = await withSkills(tx, await tx.select().from(projectAi).where(eq(projectAi.projectId, projectId)));
  return ai ?? null;
}

/** The section of a project, or null when it has none. Visitors (`drafts: false`) only get a published one. */
export async function getProjectAi(projectId: number, { drafts }: { drafts: boolean }): Promise<ProjectAiDTO | null> {
  const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId));
  if (!project) throw new HttpError(404, 'Projet introuvable');
  const ai = await findAi(db, projectId);
  return ai && (drafts || ai.published) ? ai : null;
}

/** Saves the texts and the whole list of skills (their order in the list is the display order). */
export async function saveProjectAi(
  projectId: number,
  { skills, expectedUpdatedAt, ...fields }: z.infer<typeof saveProjectAiSchema>,
): Promise<ProjectAiDTO> {
  return db.transaction(async (tx: Transaction) => {
    // Locks the project until the end of the transaction: two saves cannot both create or pass the check
    const [project] = await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).for('update');
    if (!project) throw new HttpError(404, 'Projet introuvable');
    const [current] = await tx.select({ updatedAt: projectAi.updatedAt }).from(projectAi).where(eq(projectAi.projectId, projectId));
    assertUnchanged(current?.updatedAt ?? null, expectedUpdatedAt, 'La section IA a été modifiée');

    const saved = await tx
      .insert(projectAi)
      .values({ projectId, ...fields })
      .onConflictDoUpdate({ target: projectAi.projectId, set: { ...fields, updatedAt: new Date() } })
      .returning({ id: projectAi.id });
    const { id } = onlyRow(saved, 'save project AI');
    await tx.delete(aiSkills).where(eq(aiSkills.aiId, id));
    if (skills.length > 0) {
      await tx.insert(aiSkills).values(skills.map((skill: AiSkillDTO, position: number) => ({ aiId: id, position, ...skill })));
    }
    return onlyRow([await findAi(tx, projectId)].filter((ai: ProjectAiDTO | null) => ai !== null), 'saved project AI');
  });
}
