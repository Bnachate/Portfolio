import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { excludePrivatePages, filterAnalyticsEvent } from '@/app/components/site/SiteAnalytics';

const view = (url: string) => ({ type: 'pageview' as const, url });

describe('excludePrivatePages (Vercel Web Analytics)', () => {
  it('keeps the public pages unchanged', () => {
    for (const url of [
      'https://brahimnachate.fr/',
      'https://brahimnachate.fr/experience/weborama',
      'https://brahimnachate.fr/contact?utm_source=linkedin',
      // Only whole path segments count: these are public
      'https://brahimnachate.fr/administration',
      'https://brahimnachate.fr/authors',
    ]) {
      expect(excludePrivatePages(view(url))).toEqual(view(url));
    }
  });

  it('drops the admin panel and the login page', () => {
    for (const url of ['https://brahimnachate.fr/admin', 'https://brahimnachate.fr/admin/', 'https://brahimnachate.fr/auth/login', 'https://brahimnachate.fr/auth']) {
      expect(excludePrivatePages(view(url))).toBeNull();
    }
    expect(excludePrivatePages({ type: 'event', url: 'https://brahimnachate.fr/admin' })).toBeNull();
  });
});

describe('filterAnalyticsEvent (owner opt-out)', () => {
  // In-memory stand-in for the browser's localStorage (Node's own global is not usable in tests)
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('counts a normal visitor and still drops the private pages', () => {
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/'))).toEqual(view('https://brahimnachate.fr/'));
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/admin'))).toBeNull();
  });

  it('drops every later visit once ?notrack=1 was opened in this browser', () => {
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/?notrack=1'))).toBeNull();
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/projets'))).toBeNull();
    expect(filterAnalyticsEvent({ type: 'event', url: 'https://brahimnachate.fr/contact' })).toBeNull();
  });

  it('counts visits again after ?notrack=0', () => {
    filterAnalyticsEvent(view('https://brahimnachate.fr/?notrack=1'));
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/?notrack=0'))).toEqual(view('https://brahimnachate.fr/?notrack=0'));
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/projets'))).toEqual(view('https://brahimnachate.fr/projets'));
  });

  it('ignores any other notrack value', () => {
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/?notrack=yes'))).toEqual(view('https://brahimnachate.fr/?notrack=yes'));
    expect(store.size).toBe(0);
  });

  it('still counts normal visits when the browser blocks storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('SecurityError'); },
      removeItem: () => { throw new Error('SecurityError'); },
    });
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/?notrack=1'))).toBeNull();
    expect(filterAnalyticsEvent(view('https://brahimnachate.fr/projets'))).toEqual(view('https://brahimnachate.fr/projets'));
  });
});
