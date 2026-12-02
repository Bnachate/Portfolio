import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './fixtures';

const TITLE = 'Votre cabinet ne perd plus aucun client';

test.describe('Offer page draft (visitor)', () => {
  test('answers 404 and is listed nowhere (O1)', async ({ page, request }) => {
    const response = await page.goto('/offre');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
    await expect(page.getByText(TITLE)).toHaveCount(0);

    // Not in the navigation, the footer or the sitemap
    await page.goto('/');
    await expect(page.locator('a[href="/offre"]')).toHaveCount(0);
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).not.toContain('/offre');
  });

  test('the read-only admin panel has no link to it (O1)', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByText(/Mode lecture seule/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Offre/ })).toHaveCount(0);
  });
});

test.describe('Offer page draft (admin)', () => {
  test.use({ storageState: ADMIN_STATE });

  test('opens from the admin header, marked as a draft, not indexed and accessible (O2)', async ({ page }) => {
    await page.goto('/admin');
    await page.getByRole('link', { name: 'Offre (brouillon)' }).click();

    await expect(page).toHaveURL('/offre');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TITLE);
    await expect(page.getByText(/Brouillon : cette page n'est visible que par vous/)).toBeVisible();
    await expect(page.getByText('1 500 €')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => ({ rule: v.id, targets: v.nodes.slice(0, 5).map((node) => node.target.join(' ')) }))).toEqual([]);

    // The call to action leads to the contact form
    await page.getByRole('link', { name: /Parler de votre cabinet/ }).first().click();
    await expect(page).toHaveURL('/contact');
  });
});
