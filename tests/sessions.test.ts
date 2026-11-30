import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import { eq } from 'drizzle-orm';
import { ADMIN, call, setupDatabase } from './helpers';
import * as login from '@/app/api/auth/login/route';
import * as logout from '@/app/api/auth/logout/route';
import * as me from '@/app/api/auth/me/route';
import { db } from '@/server/db';
import { sessions } from '@/server/db/schema';
import { SESSION_COOKIE } from '@/server/auth/session';
import { upsertAdmin } from '@/server/services/users';

beforeAll(setupDatabase);

const sendCookie = (token: string) => {
  (globalThis as { __testCookies?: Record<string, string> }).__testCookies = { [SESSION_COOKIE]: token };
};

/** Logs in through the API (own IP: the login rate limit allows 5 tries) and returns the cookie value. */
let loginCount = 0;
async function logIn(): Promise<string> {
  const { status, headers } = await call(login.POST, 'POST', '/api/auth/login', {
    body: { email: ADMIN.email, password: ADMIN.password },
    ip: `198.51.100.${++loginCount}`,
  });
  expect(status).toBe(200);
  const token = headers.get('set-cookie')?.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`))?.[1];
  if (!token) throw new Error('No session cookie');
  return token;
}

const whoAmI = async (token: string) => {
  sendCookie(token);
  return (await call(me.GET, 'GET', '/api/auth/me')).status;
};

describe('server-side sessions', () => {
  it('logout revokes the token, even a copy of it kept elsewhere', async () => {
    const token = await logIn();
    expect(await whoAmI(token)).toBe(200);

    sendCookie(token);
    expect((await call(logout.POST, 'POST', '/api/auth/logout')).status).toBe(200);

    // The browser dropped its cookie, but a stolen copy is now useless too
    expect(await whoAmI(token)).toBe(401);
  });

  it('logging out on one device keeps the other sessions open', async () => {
    const laptop = await logIn();
    const phone = await logIn();

    sendCookie(laptop);
    await call(logout.POST, 'POST', '/api/auth/logout');

    expect(await whoAmI(laptop)).toBe(401);
    expect(await whoAmI(phone)).toBe(200);
  });

  it('a password reset ends every session', async () => {
    const first = await logIn();
    const second = await logIn();
    await upsertAdmin(ADMIN.email, ADMIN.name, ADMIN.password);
    expect(await whoAmI(first)).toBe(401);
    expect(await whoAmI(second)).toBe(401);
  });

  it('refuses an expired session even if the token itself is still valid', async () => {
    const token = await logIn();
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await whoAmI(token)).toBe(401);
  });

  it('refuses a correctly signed token issued before sessions were stored (no sid)', async () => {
    const legacy = await new SignJWT({ email: ADMIN.email })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
    expect(await whoAmI(legacy)).toBe(401);
  });

  it('stores only a hash of the session id, and logout without a session still clears the cookie', async () => {
    const token = await logIn();
    const rows = await db.select().from(sessions);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(token).not.toContain(row.idHash);

    sendCookie('garbage');
    const { status, headers } = await call(logout.POST, 'POST', '/api/auth/logout');
    expect(status).toBe(200);
    expect(headers.get('set-cookie')).toMatch(/Max-Age=0/i);
    await db.delete(sessions).where(eq(sessions.userId, 1));
  });
});
