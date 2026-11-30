import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actAs, call, setupDatabase } from './helpers';
import * as projects from '@/app/api/projects/route';
import * as project from '@/app/api/projects/[id]/route';
import * as projectOrder from '@/app/api/projects/order/route';
import * as experiences from '@/app/api/experiences/route';
import * as experience from '@/app/api/experiences/[id]/route';
import * as companies from '@/app/api/companies/route';
import * as company from '@/app/api/companies/[id]/route';
import * as hero from '@/app/api/hero/route';

beforeAll(setupDatabase);
beforeEach(() => actAs('admin'));

// Two saves must not land within the same millisecond, or the versions would be equal
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('optimistic concurrency: a stale edit form cannot overwrite a newer save', () => {
  it('projects: 409 for a stale version, nothing saved; the fresh version saves and moves on', async () => {
    const created = (await call(projects.POST, 'POST', '/api/projects', {
      body: { title: 'Portfolio', description: 'v1', projectImageUrl: 'https://example.com/i.png' },
    })).json.data;
    expect(created.updatedAt).toEqual(expect.any(String));
    const params = { id: String(created.id) };
    const patch = (body: Record<string, unknown>) => call(project.PATCH, 'PATCH', `/api/projects/${created.id}`, { body, params });

    // Tab B saves first
    await tick();
    const saved = await patch({ description: 'v2', expectedUpdatedAt: created.updatedAt });
    expect(saved.status).toBe(200);
    expect(saved.json.data.updatedAt).not.toBe(created.updatedAt);

    // Tab A, still showing v1, saves another field: refused, v2 is kept
    const stale = await patch({ description: 'v1', demoUrl: 'https://brahimnachate.fr', expectedUpdatedAt: created.updatedAt });
    expect(stale.status).toBe(409);
    expect(stale.json.message).toMatch(/^Ce projet a été modifié entre-temps/);
    const list = (await call(projects.GET, 'GET', '/api/projects')).json.data;
    expect(list.find((p: { id: number }) => p.id === created.id)).toMatchObject({ description: 'v2', demoUrl: null });

    // With the version it just received, the next save goes through
    await tick();
    expect((await patch({ description: 'v3', expectedUpdatedAt: saved.json.data.updatedAt })).status).toBe(200);
  });

  it('projects: a reorder also counts as a change (the form would send its old position back)', async () => {
    const list = (await call(projects.GET, 'GET', '/api/projects')).json.data as { id: number; updatedAt: string }[];
    const first = list[0]!;
    await tick();
    await call(projectOrder.PUT, 'PUT', '/api/projects/order', { body: { ids: list.map((p) => p.id).reverse() } });
    const stale = await call(project.PATCH, 'PATCH', `/api/projects/${first.id}`, {
      body: { position: 0, expectedUpdatedAt: first.updatedAt },
      params: { id: String(first.id) },
    });
    expect(stale.status).toBe(409);
  });

  it('requests without a version (scripts, older clients) are not checked; a malformed version is a 400', async () => {
    const { id } = (await call(projects.GET, 'GET', '/api/projects')).json.data[0];
    const params = { id: String(id) };
    expect((await call(project.PATCH, 'PATCH', `/api/projects/${id}`, { body: { title: 'Sans version' }, params })).status).toBe(200);
    expect((await call(project.PATCH, 'PATCH', `/api/projects/${id}`, { body: { title: 'X', expectedUpdatedAt: 'hier' }, params })).status).toBe(400);
  });

  it('experiences: 409 for a stale version', async () => {
    const created = (await call(experiences.POST, 'POST', '/api/experiences', {
      body: { job: 'Développeur', company: 'ACME', description: 'v1', startDate: '2023-01-01' },
    })).json.data;
    const params = { id: String(created.id) };
    await tick();
    await call(experience.PATCH, 'PATCH', `/api/experiences/${created.id}`, { body: { description: 'v2', expectedUpdatedAt: created.updatedAt }, params });
    const stale = await call(experience.PATCH, 'PATCH', `/api/experiences/${created.id}`, {
      body: { job: 'Lead', expectedUpdatedAt: created.updatedAt },
      params,
    });
    expect(stale.status).toBe(409);
    expect(stale.json.message).toMatch(/^Cette expérience a été modifiée entre-temps/);
  });

  it('companies: 409 for a stale version', async () => {
    const acme = (await call(companies.GET, 'GET', '/api/companies')).json.data.find((c: { name: string }) => c.name === 'ACME');
    const params = { id: String(acme.id) };
    await tick();
    expect((await call(company.PATCH, 'PATCH', `/api/companies/${acme.id}`, { body: { sector: 'Industrie', expectedUpdatedAt: acme.updatedAt }, params })).status).toBe(200);
    const stale = await call(company.PATCH, 'PATCH', `/api/companies/${acme.id}`, { body: { context: 'Ancien', expectedUpdatedAt: acme.updatedAt }, params });
    expect(stale.status).toBe(409);
    expect(stale.json.message).toMatch(/^Cette entreprise a été modifiée entre-temps/);
  });

  it('hero: null means "never saved"; once saved, an old version is refused', async () => {
    const data = {
      title: 'Développeur', subtitle: 'Sous-titre', description: 'Bonjour',
      primaryButtonText: 'Contact', primaryButtonUrl: '/contact', secondaryButtonText: 'Projets', secondaryButtonUrl: '/projets',
      githubUrl: 'https://github.com/x', linkedinUrl: 'https://www.linkedin.com/in/x/', email: 'me@example.com',
      availabilityEnabled: true, availabilityText: 'Disponible',
    };
    expect((await call(hero.GET, 'GET', '/api/hero')).json.data.updatedAt).toBeNull();
    const first = await call(hero.PUT, 'PUT', '/api/hero', { body: { ...data, expectedUpdatedAt: null } });
    expect(first.status).toBe(200);

    // A second form, opened before that first save, still believes the hero was never saved
    const stale = await call(hero.PUT, 'PUT', '/api/hero', { body: { ...data, title: 'Autre', expectedUpdatedAt: null } });
    expect(stale.status).toBe(409);
    expect(stale.json.message).toMatch(/^La section d'accueil a été modifiée entre-temps/);

    await tick();
    expect((await call(hero.PUT, 'PUT', '/api/hero', { body: { ...data, title: 'Autre', expectedUpdatedAt: first.json.data.updatedAt } })).status).toBe(200);
  });

  it('visitors still get a 401 before any version check', async () => {
    const { id, updatedAt } = (await call(projects.GET, 'GET', '/api/projects')).json.data[0];
    await actAs('visitor');
    expect((await call(project.PATCH, 'PATCH', `/api/projects/${id}`, { body: { title: 'Pirate', expectedUpdatedAt: updatedAt }, params: { id: String(id) } })).status).toBe(401);
  });
});
