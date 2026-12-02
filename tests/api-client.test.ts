import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import apiClient, { getErrorMessage, onSessionExpired, unwrap } from '@/app/config/api.config';

// Stands in for the admin panel's router navigation to the login page
const sessionExpired = vi.fn();

beforeEach(() => {
  sessionExpired.mockClear();
  onSessionExpired(sessionExpired);
});

afterEach(() => {
  onSessionExpired(null);
});

type Rejected = (error: AxiosError) => Promise<never>;
const onError = (apiClient.interceptors.response as unknown as { handlers: { rejected: Rejected }[] }).handlers[0]!.rejected;

const errorFor = (url: string, status: number, message = 'Non authentifié') =>
  new AxiosError('Request failed', String(status), { url } as InternalAxiosRequestConfig, undefined, {
    status,
    data: { message },
  } as AxiosResponse);

describe('API client', () => {
  it('sends the admin back to the login page when the session expired', async () => {
    await expect(onError(errorFor('/tags', 401))).rejects.toBeInstanceOf(AxiosError);
    expect(sessionExpired).toHaveBeenCalledOnce();
  });

  it('does not redirect on a failed login, so the error can be shown', async () => {
    await expect(onError(errorFor('/auth/login', 401))).rejects.toBeInstanceOf(AxiosError);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('does not redirect on other errors', async () => {
    await expect(onError(errorFor('/tags', 409, 'Ce tag existe déjà'))).rejects.toBeInstanceOf(AxiosError);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('does nothing on a 401 when no page registered a handler (outside the admin)', async () => {
    onSessionExpired(null);
    await expect(onError(errorFor('/tags', 401))).rejects.toBeInstanceOf(AxiosError);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('reads the API error message, with a fallback', () => {
    expect(getErrorMessage(errorFor('/tags', 409, 'Ce tag existe déjà'))).toBe('Ce tag existe déjà');
    expect(getErrorMessage(new Error('boom'), 'Oups')).toBe('Oups');
  });

  it('unwraps the { data } envelope', async () => {
    expect(await unwrap(Promise.resolve({ data: { data: [1, 2] } }))).toEqual([1, 2]);
  });
});
