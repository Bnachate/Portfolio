import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import { db } from '../db';
import { sessions, users } from '../db/schema';
import { createSessionToken, SESSION_MAX_AGE, type SessionPayload } from '../auth/session';

export type SessionUser = { id: number; email: string; name: string };

// The token carries the session id; the database only keeps its hash
const hashSessionId = (sessionId: string): string => createHash('sha256').update(sessionId).digest('hex');

/** Opens a session for this user and returns its signed token (the cookie value). */
export async function createSession(user: { id: number; email: string }): Promise<string> {
  const sessionId = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000);
  await db.insert(sessions).values({ idHash: hashSessionId(sessionId), userId: user.id, expiresAt });
  // Housekeeping: expired sessions are useless
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  return createSessionToken({ userId: user.id, email: user.email, sessionId });
}

/** The user of a verified token, if its session still exists (not logged out, not expired, user not deleted). */
export async function findSessionUser(session: SessionPayload): Promise<SessionUser | null> {
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(eq(sessions.idHash, hashSessionId(session.sessionId)), eq(sessions.userId, session.userId), gt(sessions.expiresAt, new Date())),
    )
    .limit(1);
  return user ?? null;
}

/** Logout: the token of this session stops working, even if a copy of it exists elsewhere. */
export async function deleteSession(sessionId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.idHash, hashSessionId(sessionId)));
}

/** Ends every session of a user (password reset). */
export async function deleteUserSessions(userId: number): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}
