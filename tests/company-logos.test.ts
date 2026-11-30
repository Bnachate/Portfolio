import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { actAs, call, setupDatabase } from './helpers';
import * as companiesRoute from '@/app/api/companies/route';
import * as companyRoute from '@/app/api/companies/[id]/route';
import * as experiencesRoute from '@/app/api/experiences/route';
import { findEmployer, listExperiences } from '@/server/services/experiences';

beforeAll(setupDatabase);
beforeEach(() => actAs('admin'));

type Company = { id: number; name: string; logoUrl: string | null };

const companies = async (): Promise<Company[]> => (await call(companiesRoute.GET, 'GET', '/api/companies')).json.data;
const byName = async (name: string) => (await companies()).find((company) => company.name === name)!;
const patch = (id: number, body: unknown) => call(companyRoute.PATCH, 'PATCH', `/api/companies/${id}`, { body, params: { id: String(id) } });

describe('company logos', () => {
  it('starts with the logos of the CV employers, served by the site', async () => {
    expect((await byName('Weborama')).logoUrl).toBe('/logos/weborama.png');
    expect((await byName('Ipocamp')).logoUrl).toBe('/logos/ipocamp.png');
    expect((await byName('Octelio Conseil')).logoUrl).toBe('/logos/octelio-conseil.png');
  });

  it('accepts a path of the site or an http(s) URL, trimmed; empty means no logo', async () => {
    const { id } = await byName('Octelio Conseil');
    expect((await patch(id, { logoUrl: ' /logos/octelio.png ' })).json.data.logoUrl).toBe('/logos/octelio.png');
    expect((await patch(id, { logoUrl: 'https://cdn.example.com/logo.png' })).json.data.logoUrl).toBe('https://cdn.example.com/logo.png');
    expect((await patch(id, { logoUrl: '' })).json.data.logoUrl).toBeNull();
    expect((await patch(id, { logoUrl: null })).json.data.logoUrl).toBeNull();
  });

  it('refuses scripts, other sites disguised as paths, data URLs and control characters', async () => {
    const { id } = await byName('Octelio Conseil');
    for (const logoUrl of ['javascript:alert(1)', '//evil.example/x.png', '/\\evil.example/x.png', 'data:image/png;base64,AAAA', 'logo.png', '/logos/\tx.png']) {
      const response = await patch(id, { logoUrl });
      expect(response.status, logoUrl).toBe(400);
      expect(response.json.message).toMatch(/^logoUrl: Image invalide/);
    }
  });

  it('reaches the public pages: the employer page and the positions (home page block)', async () => {
    expect((await call(experiencesRoute.POST, 'POST', '/api/experiences', {
      body: { job: 'Dev', company: 'Weborama', description: 'Missions', startDate: '2024-01-01', endDate: null },
    })).status).toBe(201);
    expect((await findEmployer('weborama'))!.logoUrl).toBe('/logos/weborama.png');
    expect((await listExperiences()).find((e) => e.company === 'Weborama')!.companyLogoUrl).toBe('/logos/weborama.png');
  });

  it('is admin-only to change', async () => {
    const { id } = await byName('Ipocamp');
    await actAs('visitor');
    expect((await patch(id, { logoUrl: '/logos/pirate.png' })).status).toBe(401);
    await actAs('admin');
    expect((await byName('Ipocamp')).logoUrl).toBe('/logos/ipocamp.png');
  });
});

describe('migrations 0009 and 0010 (company logos)', () => {
  it('sets the CV logos whatever the case of the name, and keeps a logo already set', async () => {
    const pg = new PGlite();
    const run = async (name: string) => {
      const sql = readFileSync(path.join(process.cwd(), 'drizzle', `${name}.sql`), 'utf8');
      for (const statement of sql.split('--> statement-breakpoint')) if (statement.trim()) await pg.exec(statement);
    };
    const before = ['0000_init', '0001_kind_exodus', '0002_magical_stephen_strange', '0003_skill_domains', '0004_drop_tags_domain', '0005_experience_companies'];
    for (const name of before) await run(name);
    await pg.exec(`UPDATE companies SET name = 'WEBORAMA' WHERE slug = 'weborama'`);
    await run('0006_hero_availability_default');
    await run('0007_portfolio_project_image');
    await run('0008_sessions');
    await run('0009_company_logos');
    await run('0010_octelio_logo');
    const { rows } = await pg.query<{ slug: string; logo_url: string | null }>('SELECT slug, logo_url FROM companies ORDER BY slug');
    expect(rows).toEqual([
      { slug: 'ipocamp', logo_url: '/logos/ipocamp.png' },
      { slug: 'octelio-conseil', logo_url: '/logos/octelio-conseil.png' },
      { slug: 'weborama', logo_url: '/logos/weborama.png' },
    ]);
    // Replaying the data part never overwrites a logo chosen in the admin
    await pg.exec(`UPDATE companies SET logo_url = '/logos/autre.png' WHERE slug IN ('ipocamp', 'octelio-conseil')`);
    const sql = readFileSync(path.join(process.cwd(), 'drizzle', '0009_company_logos.sql'), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint').slice(1)) await pg.exec(statement);
    await run('0010_octelio_logo');
    expect((await pg.query<{ logo_url: string }>(`SELECT logo_url FROM companies WHERE slug = 'octelio-conseil'`)).rows[0]!.logo_url).toBe('/logos/autre.png');
    expect((await pg.query<{ logo_url: string }>(`SELECT logo_url FROM companies WHERE slug = 'ipocamp'`)).rows[0]!.logo_url).toBe('/logos/autre.png');
    await pg.close();
  });
});
