import { cookies } from 'next/headers';
import { findSessionUser, type SessionUser } from '../services/sessions';
import { SESSION_COOKIE, verifySessionToken, type SessionPayload } from './session';

/** The verified content of the session cookie, or null (no cookie, bad signature, expired). */
export async function readSessionCookie(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

/**
 * Returns the logged-in admin, or null.
 * The token must be valid AND its session must still exist: logging out, a password reset
 * or deleting the user revokes it at once.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await readSessionCookie();
  if (!session) return null;
  return findSessionUser(session);
}
