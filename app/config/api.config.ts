/**
 * Client for our own Next.js API (same origin, so the HttpOnly session cookie is sent automatically).
 * Every route answers `{ data }` on success and `{ message }` on error: calls resolve to `data`
 * and reject with an `ApiError`.
 */

/** An error answer of the API (`status` is the HTTP status, `message` its French message). */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * What to do when the admin session expires. The admin panel registers a Next.js router
 * navigation to the login page (see AdminDashboard): this module is not a component and
 * cannot use the router itself. Nothing is registered elsewhere, so other pages never move.
 */
let sessionExpiredHandler: (() => void) | null = null;

export function onSessionExpired(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  // An answer that is not JSON (e.g. a proxy error page) still reads as an error with no message
  const json = (await response.json().catch(() => null)) as { data?: T; message?: string } | null;
  if (!response.ok) {
    // Session expired while using the admin: back to the login page.
    // Auth routes are excluded so a wrong password shows its error instead.
    if (response.status === 401 && !path.startsWith('/auth/')) sessionExpiredHandler?.();
    throw new ApiError(response.status, json?.message ?? '');
  }
  return json?.data as T;
}

export const api = {
  get: <T>(path: string): Promise<T> => request<T>('GET', path),
  post: <T>(path: string, body?: unknown): Promise<T> => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown): Promise<T> => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown): Promise<T> => request<T>('PATCH', path, body),
  delete: (path: string): Promise<void> => request<void>('DELETE', path),
};

/** Extracts the API error message, with a fallback (network error, timeout, no message). */
export function getErrorMessage(error: unknown, fallback: string = 'Une erreur est survenue'): string {
  return (error instanceof ApiError && error.message) || fallback;
}

/** True when the server refused a save because the item changed since the form was opened (409). */
export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}
