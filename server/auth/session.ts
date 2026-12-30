import 'server-only';
import { SignJWT, jwtVerify } from 'jose';

/**
 * Session token helpers: a signed JWT naming the user and its session row (`sid`).
 * The signature proves the token was issued here; the row (server/services/sessions.ts)
 * proves it was not revoked since.
 */

export const SESSION_COOKIE = 'session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days, in seconds

export type SessionPayload = { userId: number; email: string; sessionId: string };

function getSecret(): Uint8Array<ArrayBuffer> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must be set and at least 32 characters long');
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ email: payload.email, sid: payload.sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    // Tokens issued before sessions were stored have no sid: they are refused
    if (!Number.isInteger(userId) || typeof payload.email !== 'string' || typeof payload.sid !== 'string') return null;
    return { userId, email: payload.email, sessionId: payload.sid };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: SESSION_MAX_AGE,
};
