import { expect, test } from '@playwright/test';

const CV_URL = '/CV_Brahim_Nachate_Developpeur_Full-Stack.pdf';
const PAGES = [
  { path: '/', title: 'Brahim Nachate — Développeur Full-Stack', nav: 'Accueil' },
  { path: '/projets', title: 'Projets | Brahim Nachate', nav: 'Projets' },
  { path: '/experience', title: 'Expérience | Brahim Nachate', nav: 'Expérience' },
  { path: '/competences', title: 'Compétences | Brahim Nachate', nav: 'Compétences' },
  { path: '/ia', title: "Travailler avec l'IA | Brahim Nachate", nav: 'IA' },
  { path: '/contact', title: 'Contact | Brahim Nachate', nav: 'Contact' },
];

test.describe('Public site (visitor)', () => {
  test('home shows the hero, the page tiles and the seeded content (V1)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    await page.goto('/');

    await expect(page).toHaveTitle('Brahim Nachate — Développeur Full-Stack');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Développeur Full-Stack');
    await expect(page.getByText('Ouvert aux opportunités, Île-de-France')).toBeVisible();
    const tiles = page.getByRole('region', { name: 'Pages du portfolio' });
    for (const name of ['Projets', 'Expérience', 'Compétences']) {
      await expect(tiles.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    await expect(page.getByRole('heading', { level: 2, name: 'Du marketing digital au développement' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Développeur Full-Stack Vue.js / Java' })).toBeVisible();
    // Styles and scripts load under the production CSP (no violation in the console)
    expect(errors.filter((text) => /Content Security Policy|Refused to/i.test(text))).toEqual([]);
  });

  test('outside Vercel, no analytics script is loaded (S5)', async ({ page }) => {
    const insights: string[] = [];
    page.on('request', (request) => request.url().includes('/_vercel/insights') && insights.push(request.url()));
    await page.goto('/');
    await page.goto('/experience');
    await expect(page.locator('script[src*="/_vercel/insights"]')).toHaveCount(0);
    expect(insights).toEqual([]);
  });

  test('every page has its title and the header marks it as current (V2)', async ({ page }) => {
    for (const { path, title, nav } of PAGES) {
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      const header = page.getByRole('navigation', { name: 'Navigation principale' });
      await expect(header.getByRole('link', { name: nav, exact: true })).toHaveAttribute('aria-current', 'page');
      await expect(header.locator('[aria-current="page"]')).toHaveCount(1);
    }
  });

  test('the header and the tiles lead to each page (V2)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('region', { name: 'Pages du portfolio' }).getByRole('link', { name: /Expérience/ }).click();
    await expect(page).toHaveURL('/experience');
    await expect(page.getByRole('heading', { level: 1, name: 'Expérience' })).toBeVisible();

    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Compétences' }).click();
    await expect(page).toHaveURL('/competences');
    await expect(page.getByRole('heading', { level: 2, name: 'Front-end' })).toBeVisible();

    await page.getByRole('link', { name: 'Écrire à Brahim' }).click();
    await expect(page).toHaveURL('/contact');
    await expect(page.getByRole('form', { name: 'Formulaire de contact' })).toBeVisible();
  });

  test('on a phone the navigation folds behind a "Menu" button, without horizontal scroll (V2)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    for (const path of ['/', '/experience', '/contact']) {
      await page.goto(path);
      const menu = page.getByRole('button', { name: 'Menu' });
      const nav = page.getByRole('navigation', { name: 'Navigation principale' });
      // Closed by default: only the logo and the button
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      await expect(nav).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      await menu.click();
      await expect(nav.getByRole('link', { name: 'Contact' })).toBeVisible();
      await expect(nav.getByRole('link', { name: 'CV en PDF' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.keyboard.press('Escape');
      await expect(nav).toBeHidden();
      await expect(menu).toBeFocused();
    }
    // Choosing a link navigates and closes the menu
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Compétences' }).click();
    await expect(page).toHaveURL('/competences');
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();
  });

  test('on a desktop the navigation is one row, without the "Menu" button (V2)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Contact' })).toBeVisible();
    // Still one row at the smallest desktop width, with every link
    await page.setViewportSize({ width: 1024, height: 800 });
    const tops = await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link').evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top + link.getBoundingClientRect().height / 2));
    expect(tops).toHaveLength(8);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(4);
    const header = page.getByRole('banner');
    expect((await header.boundingBox())!.height).toBeLessThan(140);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('the experience page lists the employers, each card opens its context and missions (V3)', async ({ page }) => {
    await page.goto('/experience');
    const cards = page.getByRole('region', { name: 'Entreprises' }).getByRole('link');
    await expect(cards.getByRole('heading', { level: 2 })).toHaveText(['Weborama', 'Ipocamp', 'Octelio Conseil']);
    // The missions are not on the list any more
    await expect(page.getByRole('heading', { name: /Poste actuel/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Formation' })).toBeVisible();
    await expect(page.getByText('Coding Academy by Epitech Paris')).toBeVisible();

    await cards.filter({ hasText: 'Weborama' }).click();
    await expect(page).toHaveURL('/experience/weborama');
    await expect(page).toHaveTitle('Weborama : contexte et missions | Brahim Nachate');
    await expect(page.getByRole('heading', { level: 1, name: 'Weborama' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Contexte' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'un Scrum Master' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Poste actuel : Développeur Full-Stack Vue.js / Java' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Développeur Vue.js' })).toBeVisible();

    await page.getByRole('navigation', { name: "Fil d'Ariane" }).getByRole('link', { name: 'Expérience' }).click();
    await expect(page).toHaveURL('/experience');
  });

  test('employer cards line up their names; a cut sector shows in full in a tooltip below (V3)', async ({ page }) => {
    await page.goto('/experience');
    const names = page.getByRole('region', { name: 'Entreprises' }).getByRole('heading', { level: 2 });
    const tops = await names.evaluateAll((headings) => headings.map((h) => Math.round(h.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);

    // "Legal Tech · Propriété intellectuelle" does not fit on one line of the Ipocamp card
    const sector = page.getByRole('region', { name: 'Entreprises' }).getByText('Legal Tech · Propriété intellectuelle').first();
    const tooltip = page.getByTestId('truncated-tag-tooltip');
    await expect(tooltip).toBeHidden();
    await sector.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText('Legal Tech · Propriété intellectuelle');
    const [tag, tip] = await Promise.all([sector.boundingBox(), tooltip.boundingBox()]);
    expect(tip!.y).toBeGreaterThanOrEqual(tag!.y + tag!.height);
    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();
  });

  test('employer logos load from the site; GitHub and LinkedIn links carry their icon (V15)', async ({ page }) => {
    await page.goto('/experience');
    const cards = page.getByRole('region', { name: 'Entreprises' }).getByRole('link');
    for (const [name, file] of [['Weborama', 'weborama'], ['Ipocamp', 'ipocamp'], ['Octelio Conseil', 'octelio-conseil']] as const) {
      const logo = cards.filter({ has: page.getByRole('heading', { level: 2, name }) }).getByTestId('company-logo').locator('img');
      await expect(logo).toHaveAttribute('src', `/logos/${file}.png`);
      // Really loaded (not a broken image)
      await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    }

    // Logo and name share one line, whatever the number of columns
    for (const width of [1440, 1280, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const name of ['Weborama', 'Ipocamp', 'Octelio Conseil']) {
        const heading = page.getByRole('heading', { level: 2, name, exact: true });
        const title = (await heading.boundingBox())!;
        const logo = (await cards.filter({ has: heading }).getByTestId('company-logo').boundingBox())!;
        expect(logo.x + logo.width, `${name} at ${width}px`).toBeLessThan(title.x);
        expect(Math.abs(logo.y + logo.height / 2 - (title.y + title.height / 2)), `${name} at ${width}px`).toBeLessThan(2);
        // One line of text (line height is about the font size), so no taller than the logo
        expect(title.height, `${name} at ${width}px`).toBeLessThanOrEqual(logo.height);
      }
    }

    await page.goto('/');
    const profiles = page.getByRole('navigation', { name: 'Profils en ligne' });
    await expect(profiles.getByRole('link', { name: 'GitHub' }).locator('svg')).toBeVisible();
    await expect(profiles.getByRole('link', { name: 'LinkedIn' }).locator('svg')).toBeVisible();
  });

  test('the footer leads to the AI page: its steps and their commands, no horizontal scroll on a phone (V16)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Liens du pied de page' }).getByRole('link', { name: "Travailler avec l'IA" }).click();
    await expect(page).toHaveURL('/ia');
    await expect(page).toHaveTitle("Travailler avec l'IA | Brahim Nachate");
    const steps = page.getByRole('list', { name: 'Skills utilisées' });
    await expect(steps.getByRole('listitem')).toHaveCount(8);
    await expect(steps.getByRole('link', { name: '/implement-feature' })).toHaveAttribute('target', '_blank');
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('an unknown employer page answers 404 (V3)', async ({ page }) => {
    expect((await page.goto('/experience/inconnue'))?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible();
    expect((await page.goto('/experience/..%2Fadmin'))?.status()).toBe(404);
  });

  test('an unknown address shows the French 404 page, with the site header and a way back (V14)', async ({ page }) => {
    expect((await page.goto('/page-inconnue'))?.status()).toBe(404);
    await expect(page).toHaveTitle('Page introuvable | Brahim Nachate');
    await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible();
    await expect(page.getByText('This page could not be found')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Liens du pied de page' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Pages du site' }).getByRole('link', { name: 'Les projets' }).click();
    await expect(page).toHaveURL('/projets');
    await page.goto('/page-inconnue');
    await page.getByRole('link', { name: "Retour à l'accueil" }).click();
    await expect(page).toHaveURL('/');
  });

  // Case studies are switched off (CASE_STUDIES_ENABLED = false in app/config/content.ts).
  // When they come back, restore the journey "a project opens its case study" and the 404 checks.
  test('case studies are switched off: no button, every case study URL leads home (V5)', async ({ page }) => {
    await page.goto('/projets');
    await expect(page.getByRole('heading', { level: 1, name: 'Projets' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Lire l'étude de cas/ })).toHaveCount(0);

    for (const path of ['/projets/1', '/projets/999999', '/projets/abc']) {
      await page.goto(path);
      await expect(page).toHaveURL('/');
    }
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    expect(sitemap).not.toMatch(/\/projets\/\d+/);
  });

  test('links and buttons show a pointer cursor (V10)', async ({ page }) => {
    await page.goto('/contact');
    const cursor = (locator: ReturnType<typeof page.getByRole>) => locator.first().evaluate((element) => getComputedStyle(element).cursor);
    expect(await cursor(page.getByRole('button', { name: /Envoyer le message/ }))).toBe('pointer');
    expect(await cursor(page.getByRole('link', { name: 'Projets', exact: true }))).toBe('pointer');
  });

  test('the full CV can be opened (V4)', async ({ page, request }) => {
    await page.goto('/experience');
    await expect(page.getByRole('link', { name: 'CV en PDF', exact: true })).toHaveAttribute('href', CV_URL);
    await expect(page.getByRole('link', { name: 'Télécharger le CV en PDF' })).toHaveAttribute('href', CV_URL);

    const pdf = await request.get(CV_URL);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    // No CSP on the PDF, so the browser viewer keeps working
    expect(pdf.headers()['content-security-policy']).toBeUndefined();
  });

  test('no email address or phone number is published (V6)', async ({ page }) => {
    for (const { path } of PAGES) {
      await page.goto(path);
      // What a visitor (or a scraper reading the rendered page) can see
      const visibleText = await page.locator('body').innerText();
      expect(visibleText).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
      expect(visibleText).not.toMatch(/\+33|0[67](?:[ .]?\d{2}){4}/);
      await expect(page.locator('a[href^="mailto:"], a[href^="tel:"]')).toHaveCount(0);
    }
    await expect(page.getByText('Je réponds à chaque message par e-mail.')).toBeVisible();
  });

  test('pages are served with the security headers (S2)', async ({ page }) => {
    for (const path of ['/', '/projets']) {
      const headers = (await page.goto(path))!.headers();
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(headers['x-frame-options']).toBe('DENY');
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(headers['permissions-policy']).toContain('camera=()');
      expect(headers['strict-transport-security']).toContain('max-age=');
      expect(headers['x-powered-by']).toBeUndefined();
    }
  });

  test('SEO files and link previews are served (V8)', async ({ page, request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Sitemap:');
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    for (const path of ['/projets', '/experience', '/competences', '/contact']) {
      expect(xml).toContain(`${path}</loc>`);
    }

    const image = await request.get('/opengraph-image');
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');

    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/opengraph-image/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await page.goto('/experience');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/experience$/);
  });
});
