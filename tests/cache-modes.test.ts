import { afterEach, describe, expect, it, vi } from 'vitest';

const cacheSpy = vi.hoisted(() => vi.fn((read: unknown) => read));
vi.mock('next/cache', () => ({ unstable_cache: cacheSpy, revalidateTag: vi.fn() }));

const loadCache = async (env: Record<string, string>) => {
  vi.resetModules();
  cacheSpy.mockClear();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  await import('@/server/cache');
};

afterEach(() => vi.unstubAllEnvs());

describe('public data cache', () => {
  it('is off in development: a migration or a script shows at once', async () => {
    await loadCache({ NODE_ENV: 'development' });
    expect(cacheSpy).not.toHaveBeenCalled();
  });

  it('is named after the build in production: a new build never reads the data of an earlier one', async () => {
    await loadCache({ NODE_ENV: 'production', BUILD_STAMP: 'build-a' });
    expect(cacheSpy).toHaveBeenCalledTimes(9);
    for (const call of cacheSpy.mock.calls as unknown[][]) expect(call[1]).toEqual([expect.any(String), 'build-a']);
  });
});
