import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidateTag } from 'next/cache';
import { actAs, call, setupDatabase } from './helpers';
import * as projects from '@/app/api/projects/route';
import * as project from '@/app/api/projects/[id]/route';
import * as projectOrder from '@/app/api/projects/order/route';
import * as experiences from '@/app/api/experiences/route';
import * as experience from '@/app/api/experiences/[id]/route';
import * as experienceOrder from '@/app/api/experiences/order/route';
import * as tags from '@/app/api/tags/route';
import * as tag from '@/app/api/tags/[id]/route';
import * as domains from '@/app/api/skill-domains/route';
import * as domain from '@/app/api/skill-domains/[id]/route';
import * as domainOrder from '@/app/api/skill-domains/order/route';
import * as companies from '@/app/api/companies/route';
import * as company from '@/app/api/companies/[id]/route';
import * as hero from '@/app/api/hero/route';
import * as contacts from '@/app/api/contacts/route';
import { PUBLIC_CONTENT_TAG } from '@/server/cache';

beforeAll(setupDatabase);
beforeEach(async () => {
  await actAs('admin');
  vi.mocked(revalidateTag).mockClear();
});

const expired = () => vi.mocked(revalidateTag).mock.calls.filter(([cacheTag]) => cacheTag === PUBLIC_CONTENT_TAG);

/** Runs a request and tells whether it expired the public pages' cache (immediately, not stale-while-revalidate). */
async function expires(run: () => Promise<{ status: number }>): Promise<boolean> {
  vi.mocked(revalidateTag).mockClear();
  const { status } = await run();
  expect(status).toBeLessThan(500);
  const calls = expired();
  for (const [, profile] of calls) expect(profile).toEqual({ expire: 0 });
  return calls.length > 0;
}

describe('public pages cache', () => {
  it('every admin write to the public content expires it', async () => {
    const tagId = (await call(tags.POST, 'POST', '/api/tags', { body: { name: 'Elixir' } })).json.data.id;
    expect(expired()).toHaveLength(1);
    expect(await expires(() => call(tag.PATCH, 'PATCH', `/api/tags/${tagId}`, { body: { name: 'Elixir 2' }, params: { id: String(tagId) } }))).toBe(true);

    const p = (await call(projects.POST, 'POST', '/api/projects', { body: { title: 'P', description: 'D', projectImageUrl: 'https://example.com/i.png' } })).json.data;
    expect(await expires(() => call(project.PATCH, 'PATCH', `/api/projects/${p.id}`, { body: { title: 'P2' }, params: { id: String(p.id) } }))).toBe(true);
    const projectIds = (await call(projects.GET, 'GET', '/api/projects')).json.data.map((x: { id: number }) => x.id);
    expect(await expires(() => call(projectOrder.PUT, 'PUT', '/api/projects/order', { body: { ids: projectIds } }))).toBe(true);
    expect(await expires(() => call(project.DELETE, 'DELETE', `/api/projects/${p.id}`, { params: { id: String(p.id) } }))).toBe(true);

    const e = (await call(experiences.POST, 'POST', '/api/experiences', { body: { job: 'Dev', company: 'Cache SA', description: 'D', startDate: '2024-01-01' } })).json.data;
    expect(await expires(() => call(experience.PATCH, 'PATCH', `/api/experiences/${e.id}`, { body: { job: 'Lead' }, params: { id: String(e.id) } }))).toBe(true);
    const experienceIds = (await call(experiences.GET, 'GET', '/api/experiences')).json.data.map((x: { id: number }) => x.id);
    expect(await expires(() => call(experienceOrder.PUT, 'PUT', '/api/experiences/order', { body: { ids: experienceIds } }))).toBe(true);

    const c = (await call(companies.GET, 'GET', '/api/companies')).json.data.find((x: { name: string }) => x.name === 'Cache SA');
    expect(await expires(() => call(company.PATCH, 'PATCH', `/api/companies/${c.id}`, { body: { sector: 'Tests' }, params: { id: String(c.id) } }))).toBe(true);
    expect(await expires(() => call(experience.DELETE, 'DELETE', `/api/experiences/${e.id}`, { params: { id: String(e.id) } }))).toBe(true);
    expect(await expires(() => call(company.DELETE, 'DELETE', `/api/companies/${c.id}`, { params: { id: String(c.id) } }))).toBe(true);

    const d = (await call(domains.POST, 'POST', '/api/skill-domains', { body: { name: 'Cache' } })).json.data;
    expect(await expires(() => call(domain.PATCH, 'PATCH', `/api/skill-domains/${d.id}`, { body: { name: 'Cache 2' }, params: { id: String(d.id) } }))).toBe(true);
    const domainIds = (await call(domains.GET, 'GET', '/api/skill-domains')).json.data.map((x: { id: number }) => x.id);
    expect(await expires(() => call(domainOrder.PUT, 'PUT', '/api/skill-domains/order', { body: { ids: domainIds } }))).toBe(true);
    expect(await expires(() => call(domain.DELETE, 'DELETE', `/api/skill-domains/${d.id}`, { params: { id: String(d.id) } }))).toBe(true);
    expect(await expires(() => call(tag.DELETE, 'DELETE', `/api/tags/${tagId}`, { params: { id: String(tagId) } }))).toBe(true);

    const heroData = (await call(hero.GET, 'GET', '/api/hero')).json.data;
    expect(await expires(() => call(hero.PUT, 'PUT', '/api/hero', { body: heroData }))).toBe(true);
  });

  it('reads, refused writes and contact messages leave it alone', async () => {
    expect(await expires(() => call(projects.GET, 'GET', '/api/projects'))).toBe(false);
    // Invalid input, unknown item: nothing changed
    expect(await expires(() => call(projects.POST, 'POST', '/api/projects', { body: { title: '' } }))).toBe(false);
    expect(await expires(() => call(project.PATCH, 'PATCH', '/api/projects/99999', { body: { title: 'X' }, params: { id: '99999' } }))).toBe(false);
    // Contact messages never show on the public pages
    await actAs('visitor');
    expect(await expires(() => call(contacts.POST, 'POST', '/api/contacts', { body: { name: 'Ada', email: 'ada@example.com', subject: 'S', message: 'M' }, ip: '198.51.100.60' }))).toBe(false);
    // Visitors cannot write
    expect(await expires(() => call(tags.POST, 'POST', '/api/tags', { body: { name: 'Pirate' } }))).toBe(false);
  });
});
