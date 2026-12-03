import { createHash } from 'node:crypto';
import { and, count, eq, gte, lt, lte, or } from 'drizzle-orm';
import { db } from './db';
import { onlyRow } from './db/rows';
import { rateLimitHits } from './db/schema';
import { HttpError } from './http';

/**
 * Best-effort client IP. On Vercel, `x-forwarded-for` is set by the platform
 * (its first entry is the real client), so it cannot be spoofed by the visitor.
 */
export function getClientIp(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

/** Hits older than this are deleted, whatever their key. */
export const HIT_RETENTION_MS = 24 * 60 * 60 * 1000;

// IPs are personal data: only a salted hash is stored
function hashIp(ip: string): string {
  return createHash('sha256').update(`${process.env.SESSION_SECRET ?? ''}:${ip}`).digest('hex').slice(0, 32);
}

/**
 * Allows at most `limit` hits per `windowMs` for this action and client, otherwise throws a 429.
 * Fails open: if the database check itself fails, the request is let through (and logged),
 * so a rate-limit outage never breaks the contact form.
 */
export async function rateLimit(request: Request, action: string, { limit, windowMs }: { limit: number; windowMs: number }): Promise<void> {
  const key = `${action}:${hashIp(getClientIp(request))}`;
  const since = new Date(Date.now() - windowMs);

  let hits: number;
  try {
    // Record the hit first, then count the hits up to it: counting first let parallel requests
    // all read the same count before any of them was stored, and all get through.
    // Blocked hits are stored too, so a client that keeps hammering stays blocked.
    const hit = onlyRow(await db.insert(rateLimitHits).values({ key }).returning({ id: rateLimitHits.id }), 'rate limit hit');
    const rows = await db
      .select({ value: count() })
      .from(rateLimitHits)
      .where(and(eq(rateLimitHits.key, key), gte(rateLimitHits.createdAt, since), lte(rateLimitHits.id, hit.id)));
    hits = onlyRow(rows, 'rate limit count').value;
    // Housekeeping: drop this client's expired hits, and anyone's older than a day
    // (the longest window is an hour; /mentions-legales promises they are gone within 24 hours)
    await db
      .delete(rateLimitHits)
      .where(or(and(eq(rateLimitHits.key, key), lt(rateLimitHits.createdAt, since)), lt(rateLimitHits.createdAt, new Date(Date.now() - HIT_RETENTION_MS))));
  } catch (error) {
    console.error('Rate limit check failed, letting the request through:', error);
    return;
  }

  if (hits > limit) throw new HttpError(429, 'Trop de tentatives. Merci de réessayer un peu plus tard.');
}
