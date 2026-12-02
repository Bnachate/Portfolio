import axios, { AxiosError } from 'axios';
import type { AxiosResponse } from 'axios';

/**
 * Axios client for our own Next.js API (same origin, so the HttpOnly
 * session cookie is sent automatically).
 * Every route answers `{ data }` on success and `{ message }` on error.
 */
const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * What to do when the admin session expires. The admin panel registers a Next.js router
 * navigation to the login page (see AdminDashboard): this module is not a component and
 * cannot use the router itself. Nothing is registered elsewhere, so other pages never move.
 */
let sessionExpiredHandler: (() => void) | null = null;

export function onSessionExpired(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

// Session expired while using the admin: send the user back to the login page.
// Auth routes are excluded so a wrong password shows its error instead of reloading the page.
apiClient.interceptors.response.use(
  (response: AxiosResponse<unknown>) => response,
  (error: AxiosError) => {
    const isAuthRoute = error.config?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthRoute) {
      sessionExpiredHandler?.();
    }
    return Promise.reject(error);
  },
);

/** Extracts the API error message, with a fallback. */
export function getErrorMessage(error: unknown, fallback: string = 'Une erreur est survenue'): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

/** True when the server refused a save because the item changed since the form was opened (409). */
export function isConflict(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 409;
}

/** Unwraps the `{ data }` envelope. */
export async function unwrap<T>(request: Promise<{ data: { data: T } }>): Promise<T> {
  const response = await request;
  return response.data.data;
}

export default apiClient;
