import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { actAs, call, setupDatabase } from './helpers';
import * as contacts from '@/app/api/contacts/route';
import { db } from '@/server/db';
import { contactMessages, rateLimitHits } from '@/server/db/schema';
import { CONTACT_RETENTION_MONTHS, retentionLimit } from '@/server/services/contacts';
import { HIT_RETENTION_MS, rateLimit } from '@/server/rate-limit';

beforeAll(setupDatabase);
beforeEach(() => actAs('admin'));

const message = { name: 'Ada', email: 'ada@example.com', subject: 'Mission', message: 'Bonjour' };
const monthsAgo = (months: number, days: number = 0) => {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  date.setDate(date.getDate() - days);
  return date;
};

describe('contact messages retention', () => {
  it('keeps messages 12 months, as the legal page says', () => {
    expect(CONTACT_RETENTION_MONTHS).toBe(12);
    expect(retentionLimit(new Date('2026-11-30T12:00:00Z')).toISOString()).toBe('2025-11-30T12:00:00.000Z');
  });

  it('deletes messages older than the retention period when the admin reads them, and keeps the others', async () => {
    const [old] = await db.insert(contactMessages).values({ ...message, name: 'Ancien', createdAt: monthsAgo(12, 2) }).returning();
    const [recent] = await db.insert(contactMessages).values({ ...message, name: 'Récent', createdAt: monthsAgo(11) }).returning();

    const names = (await call(contacts.GET, 'GET', '/api/contacts')).json.data.map((m: { name: string }) => m.name);
    expect(names).toContain('Récent');
    expect(names).not.toContain('Ancien');
    expect(await db.select().from(contactMessages).where(eq(contactMessages.id, old!.id))).toEqual([]);
    expect(await db.select().from(contactMessages).where(eq(contactMessages.id, recent!.id))).toHaveLength(1);
  });

  it('also purges when a new message arrives (even if the admin never opens the messages)', async () => {
    const [old] = await db.insert(contactMessages).values({ ...message, name: 'Oublié', createdAt: monthsAgo(13) }).returning();
    await actAs('visitor');
    expect((await call(contacts.POST, 'POST', '/api/contacts', { body: message, ip: '198.51.100.40' })).status).toBe(201);
    expect(await db.select().from(contactMessages).where(eq(contactMessages.id, old!.id))).toEqual([]);
  });
});

describe('rate limit hits retention', () => {
  it('drops anyone\'s hits older than 24 hours, and keeps the recent ones', async () => {
    const [stale] = await db.insert(rateLimitHits).values({ key: 'contact:someone-else', createdAt: new Date(Date.now() - HIT_RETENTION_MS - 60_000) }).returning();
    const [fresh] = await db.insert(rateLimitHits).values({ key: 'contact:another-one', createdAt: new Date(Date.now() - 60_000) }).returning();

    await rateLimit(new Request('http://localhost/api', { headers: { 'x-forwarded-for': '198.51.100.41' } }), 'contact', { limit: 5, windowMs: 60 * 60 * 1000 });

    expect(await db.select().from(rateLimitHits).where(eq(rateLimitHits.id, stale!.id))).toEqual([]);
    expect(await db.select().from(rateLimitHits).where(eq(rateLimitHits.id, fresh!.id))).toHaveLength(1);
  });
});
