import { NextResponse } from 'next/server';
import { handler } from '@/server/http';
import { readSessionCookie } from '@/server/auth';
import { deleteSession } from '@/server/services/sessions';
import { SESSION_COOKIE, sessionCookieOptions } from '@/server/auth/session';

export const POST = handler(async () => {
  // Revoke the session on the server: a copy of the token stops working too
  const session = await readSessionCookie();
  if (session) await deleteSession(session.sessionId);

  const response = NextResponse.json({ data: null });
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions, maxAge: 0 });
  return response;
});
