import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidateTag } from 'next/cache';
import { PGlite } from '@electric-sql/pglite';
import { actAs, call, setupDatabase } from './helpers';
import * as aiRoute from '@/app/api/projects/[id]/ai/route';
import * as projects from '@/app/api/projects/route';
import * as project from '@/app/api/projects/[id]/route';
import sitemap from '@/app/sitemap';
import { db } from '@/server/db';
import { aiSkills, projectAi } from '@/server/db/schema';
import { listPublishedAi } from '@/server/services/project-ai';

beforeAll(setupDatabase);
beforeEach(() => actAs('admin'));

// Lets the clock move between two writes, so their updated_at differ
const tick = () => new Promise((resolve) => setTimeout(resolve, 15));

const createProject = async (title = 'Projet'): Promise<number> =>
  (await call(projects.POST, 'POST', '/api/projects', { body: { title, description: 'D', projectImageUrl: 'https://example.com/i.png' } })).json.data.id;
const getAi = (id: number | string) => call(aiRoute.GET, 'GET', `/api/projects/${id}/ai`, { params: { id: String(id) } });
const putAi = (id: number | string, body: unknown) => call(aiRoute.PUT, 'PUT', `/api/projects/${id}/ai`, { body, params: { id: String(id) } });

const SHIP = { skill: '/ship', title: 'Livrer', description: 'Commite et pousse.', url: 'https://example.com/ship' };
const REVIEW = { skill: '/code-review', title: 'Relire', description: 'Cherche les bugs.', url: null };
const AI = { published: true, intro: 'Intro', method: 'Un.\n\n- deux', guardrails: '- A', mistake: 'Oups', guidelinesUrl: 'https://example.com/claude', skills: [SHIP, REVIEW] };

describe('AI section of a project', () => {
  it('is created, read back with its skills in order, then replaced as a whole', async () => {
    const id = await createProject();
    expect((await getAi(id)).json.data).toBeNull();

    const created = await putAi(id, { ...AI, expectedUpdatedAt: null });
    expect(created.status).toBe(200);
    expect(created.json.data).toEqual({ projectId: id, ...AI, updatedAt: expect.any(String) });

    await tick();
    const reordered = await putAi(id, { ...AI, intro: '  ', skills: [REVIEW, { ...SHIP, url: '' }], expectedUpdatedAt: created.json.data.updatedAt });
    expect(reordered.json.data.intro).toBeNull();
    expect(reordered.json.data.skills).toEqual([REVIEW, { ...SHIP, url: null }]);
    expect((await getAi(id)).json.data).toEqual(reordered.json.data);
    // One section per project, and no skill left over from the first version
    expect(await db.$count(projectAi)).toBe(1);
    expect(await db.$count(aiSkills)).toBe(2);
  });

  it('keeps a draft away from visitors, in the API and on the public pages', async () => {
    const id = await createProject('Brouillon');
    await putAi(id, { ...AI, published: false, intro: 'Secret' });
    expect((await getAi(id)).json.data.intro).toBe('Secret');
    expect((await listPublishedAi()).map((ai) => ai.projectId)).not.toContain(id);

    await actAs('visitor');
    const draft = await getAi(id);
    expect(draft.status).toBe(200);
    expect(draft.json.data).toBeNull();
    const list = await call(projects.GET, 'GET', '/api/projects');
    expect(JSON.stringify(list.json)).not.toContain('Secret');

    await actAs('admin');
    await putAi(id, { ...AI, intro: 'Public' });
    await actAs('visitor');
    expect((await getAi(id)).json.data.intro).toBe('Public');
    expect((await listPublishedAi()).map((ai) => ai.projectId)).toContain(id);
  });

  it('is admin-only to change', async () => {
    const id = await createProject();
    await actAs('visitor');
    expect((await putAi(id, AI)).status).toBe(401);
    await actAs('admin');
    expect((await getAi(id)).json.data).toBeNull();
  });

  it('refuses a save from a stale form: created, then changed, by another tab', async () => {
    const id = await createProject();
    const first = await putAi(id, { ...AI, expectedUpdatedAt: null });
    const secondCreation = await putAi(id, { ...AI, intro: 'Autre', skills: [], expectedUpdatedAt: null });
    expect(secondCreation.status).toBe(409);
    expect(secondCreation.json.message).toMatch(/^La section IA a été modifiée entre-temps/);

    await tick();
    await putAi(id, { ...AI, intro: 'V2', expectedUpdatedAt: first.json.data.updatedAt });
    expect((await putAi(id, { ...AI, intro: 'V1 bis', skills: [], expectedUpdatedAt: first.json.data.updatedAt })).status).toBe(409);
    const kept = (await getAi(id)).json.data;
    expect([kept.intro, kept.skills.length]).toEqual(['V2', 2]);
  });

  it.each([
    ['a javascript: link on a skill', { skills: [{ ...SHIP, url: 'javascript:alert(1)' }] }, /url/],
    ['a javascript: guidelines link', { guidelinesUrl: 'javascript:alert(1)' }, /guidelinesUrl/],
    ['a blank skill name', { skills: [{ ...SHIP, skill: '   ' }] }, /skill/],
    ['a missing description', { skills: [{ skill: '/x', title: 'X' }] }, /description/],
    ['a null byte', { method: 'a\u0000b' }, /method/],
    ['a text too long', { mistake: 'x'.repeat(3001) }, /mistake/],
    ['too many skills', { skills: Array.from({ length: 31 }, () => SHIP) }, /skills/],
    ['a published flag that is not a boolean', { published: 'oui' }, /published/],
  ])('refuses %s', async (_name, change, field) => {
    const id = await createProject();
    const { status, json } = await putAi(id, { ...AI, ...change });
    expect(status).toBe(400);
    expect(json.message).toMatch(field);
    expect((await getAi(id)).json.data).toBeNull();
  });

  it('answers 404 for an unknown project, 400 for an invalid id', async () => {
    expect((await getAi(99999)).status).toBe(404);
    expect((await putAi(99999, AI)).status).toBe(404);
    expect((await getAi('abc')).status).toBe(400);
    // Beyond the Postgres integer range: refused before reaching the database (was a 500)
    expect((await getAi('99999999999')).status).toBe(400);
  });

  it('goes away with its project', async () => {
    const id = await createProject();
    await putAi(id, AI);
    const before = await db.$count(aiSkills);
    expect((await call(project.DELETE, 'DELETE', `/api/projects/${id}`, { params: { id: String(id) } })).status).toBe(200);
    expect((await db.select().from(projectAi)).map((row) => row.projectId)).not.toContain(id);
    expect(await db.$count(aiSkills)).toBe(before - 2);
  });

  it('leaves an open project form valid: the two are saved separately', async () => {
    const id = await createProject();
    const list = (await call(projects.GET, 'GET', '/api/projects')).json.data as { id: number; updatedAt: string }[];
    await putAi(id, AI);
    const saved = await call(project.PATCH, 'PATCH', `/api/projects/${id}`, {
      body: { title: 'Renommé', expectedUpdatedAt: list.find((p) => p.id === id)!.updatedAt },
      params: { id: String(id) },
    });
    expect(saved.status).toBe(200);
  });

  it('expires the public cache when saved, and moves the date of /projets only once published', async () => {
    const id = await createProject();
    const lastmod = async () => new Date((await sitemap()).find((entry) => entry.url.endsWith('/projets'))!.lastModified!).getTime();
    const before = await lastmod();
    await tick();
    await putAi(id, { ...AI, published: false });
    expect(await lastmod()).toBe(before);

    vi.mocked(revalidateTag).mockClear();
    await tick();
    await putAi(id, AI);
    expect(revalidateTag).toHaveBeenCalledWith('public-content', { expire: 0 });
    expect(await lastmod()).toBeGreaterThan(before);
  });
});

describe('migration 0011 (AI section)', () => {
  const migrate = async (pg: PGlite, names: string[]) => {
    for (const name of names) {
      const sql = readFileSync(path.join(process.cwd(), 'drizzle', `${name}.sql`), 'utf8').replace(/\r\n/g, '\n');
      for (const statement of sql.split('--> statement-breakpoint')) if (statement.trim()) await pg.exec(statement);
    }
  };
  const journal = JSON.parse(readFileSync(path.join(process.cwd(), 'drizzle', 'meta', '_journal.json'), 'utf8')) as { entries: { tag: string }[] };
  const tags = journal.entries.map((entry) => entry.tag);
  const before = tags.slice(0, tags.indexOf('0011_project_ai'));

  it('publishes the former texts under the project of this repository only, skills in order with valid links', async () => {
    const pg = new PGlite();
    await migrate(pg, before);
    await pg.exec(`INSERT INTO projects (title, description, project_image_url, github_url, position) VALUES
      ('Portfolio', 'd', 'https://example.com/a.png', 'https://github.com/BNACHATE/Portfolio.git', 0),
      ('Autre', 'd', 'https://example.com/b.png', 'https://github.com/Bnachate/Portfolio-2', 1),
      ('Sans dépôt', 'd', 'https://example.com/c.png', NULL, 2)`);
    await migrate(pg, ['0011_project_ai']);

    const sections = (await pg.query<{ title: string; published: boolean; intro: string; method: string; guardrails: string; mistake: string }>(
      'SELECT p.title, a.* FROM project_ai a JOIN projects p ON p.id = a.project_id',
    )).rows;
    expect(sections.map((s) => [s.title, s.published])).toEqual([['Portfolio', true]]);
    expect(sections[0]!.intro).toMatch(/^Ma façon de travailler avec l'IA/);
    expect(sections[0]!.method.split('\n\n')).toHaveLength(3);
    expect(sections[0]!.guardrails.split('\n').every((line) => line.startsWith('- '))).toBe(true);
    expect(sections[0]!.mistake).toMatch(/^L'IA se trompe aussi/);

    const skills = (await pg.query<{ skill: string; url: string | null }>('SELECT skill, url FROM ai_skills ORDER BY position')).rows;
    expect(skills.map((s) => s.skill)).toEqual(['/implement-feature', '/db-change', '/api-resource', '/test-usecases', '/code-review', '/ship', '/smoke-check', '/prod-db']);
    for (const { skill, url } of skills) {
      if (skill === '/code-review') expect(url).toBeNull(); // Ships with Claude Code
      else {
        expect(url).toBe(`https://github.com/Bnachate/Portfolio/blob/main/.claude/skills${skill}/SKILL.md`);
        expect(existsSync(path.join(process.cwd(), '.claude', 'skills', skill.slice(1), 'SKILL.md')), skill).toBe(true);
      }
    }
    await pg.close();
  });

  it('creates nothing when no project is this repository', async () => {
    const pg = new PGlite();
    await migrate(pg, [...before, '0011_project_ai']);
    expect((await pg.query('SELECT * FROM project_ai')).rows).toEqual([]);
    expect((await pg.query('SELECT * FROM ai_skills')).rows).toEqual([]);
    await pg.close();
  });
});
