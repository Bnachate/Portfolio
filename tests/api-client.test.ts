import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, getErrorMessage, isConflict, onSessionExpired } from '@/app/config/api.config';

// Stands in for the admin panel's router navigation to the login page
const sessionExpired = vi.fn();

// The next fetch answers this status and JSON body
const answer = (status: number, body: unknown) => {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

beforeEach(() => {
  sessionExpired.mockClear();
  onSessionExpired(sessionExpired);
});

afterEach(() => {
  onSessionExpired(null);
  vi.unstubAllGlobals();
});

describe('API client', () => {
  it('unwraps the { data } envelope and sends JSON to /api', async () => {
    const fetchMock = answer(201, { data: { id: 1 } });
    expect(await api.post('/tags', { name: 'Go' })).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledWith('/api/tags', expect.objectContaining({ method: 'POST', body: '{"name":"Go"}' }));
  });

  it('sends the admin back to the login page when the session expired', async () => {
    answer(401, { message: 'Non authentifié' });
    await expect(api.get('/tags')).rejects.toBeInstanceOf(ApiError);
    expect(sessionExpired).toHaveBeenCalledOnce();
  });

  it('does not redirect on a failed login, so the error can be shown', async () => {
    answer(401, { message: 'Email ou mot de passe incorrect' });
    await expect(api.post('/auth/login', {})).rejects.toBeInstanceOf(ApiError);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('does not redirect on other errors', async () => {
    answer(409, { message: 'Ce tag existe déjà' });
    await expect(api.post('/tags', {})).rejects.toBeInstanceOf(ApiError);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('does nothing on a 401 when no page registered a handler (outside the admin)', async () => {
    onSessionExpired(null);
    answer(401, {});
    await expect(api.get('/tags')).rejects.toBeInstanceOf(ApiError);
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('reads the API error message and the conflict status, with a fallback', async () => {
    answer(409, { message: 'Ce tag existe déjà' });
    const error = await api.post('/tags', {}).catch((err: unknown) => err);
    expect(getErrorMessage(error)).toBe('Ce tag existe déjà');
    expect(isConflict(error)).toBe(true);
    expect(getErrorMessage(new Error('boom'), 'Oups')).toBe('Oups');
  });

  it('an answer that is not JSON still fails with the fallback message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Bad gateway</html>', { status: 502 })));
    const error = await api.get('/tags').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(getErrorMessage(error, 'Oups')).toBe('Oups');
  });
});
