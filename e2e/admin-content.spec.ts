import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN_STATE, confirmDeletion } from './fixtures';

test.use({ storageState: ADMIN_STATE });

async function openTab(page: Page, name: string) {
  await page.goto('/admin');
  await page.getByRole('tab', { name }).click();
}

// Domain picked in a tag's select (values are domain ids)
const selectedDomain = (page: Page, tag: string) => page.getByLabel(`Domaine de ${tag}`).locator('option:checked');

// Job titles of the experiences table, in display order
const jobsInTable = (page: Page) => page.getByRole('row').locator('td:nth-child(2) span.font-bold').allTextContents();

test.describe('Admin - experiences', () => {
  test('create, edit and delete an experience, reflected on the public site (E1, E2, E3)', async ({ page }) => {
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Nouvelle expérience' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Titre du poste').fill('Ingénieur E2E');
    await dialog.getByLabel('Entreprise').fill('Playwright Corp');
    await dialog.getByLabel('Date de début').fill('2019-03-01');
    await dialog.getByLabel('Date de fin (vide = poste actuel)').fill('2020-02-01');
    await dialog.getByLabel('Description').fill('Tests de bout en bout');
    await dialog.getByLabel('Tags', { exact: true }).click();
    await page.getByRole('menuitemcheckbox', { name: 'TypeScript' }).click();
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Créer', exact: true }).click();

    const row = page.getByRole('row').filter({ hasText: 'Ingénieur E2E' });
    await expect(row).toContainText('Playwright Corp');
    await expect(row).toContainText('TypeScript');
    // New experiences go to the end of the list
    expect((await jobsInTable(page)).at(-1)).toBe('Ingénieur E2E');

    // A new company name creates its employer: a card on /experience, a page with the position
    await page.goto('/experience');
    await page.getByRole('region', { name: 'Entreprises' }).getByRole('link', { name: /Playwright Corp/ }).click();
    await expect(page).toHaveURL('/experience/playwright-corp');
    await expect(page.getByRole('heading', { level: 1, name: 'Playwright Corp' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Ingénieur E2E' })).toBeVisible();
    await expect(page.getByText('Mars 2019 - Févr. 2020').first()).toBeVisible();

    // Edit
    await page.goto('/admin');
    await row.getByRole('button', { name: 'Modifier Ingénieur E2E' }).click();
    await dialog.getByLabel('Entreprise').fill('Playwright SAS');
    await dialog.getByRole('button', { name: 'Mettre à jour' }).click();
    await expect(row).toContainText('Playwright SAS');

    // Delete, after the in-row confirmation
    await row.getByRole('button', { name: 'Supprimer Ingénieur E2E' }).click();
    await confirmDeletion(page, 'Supprimer « Ingénieur E2E » ?');
    await expect(row).toHaveCount(0);
    await page.goto('/experience');
    await expect(page.getByRole('heading', { name: 'Playwright SAS' })).toHaveCount(0);

    // Both employers are now unused: delete them from the "Entreprises" tab (C2)
    await openTab(page, 'Entreprises');
    for (const name of ['Playwright Corp', 'Playwright SAS']) {
      await page.getByRole('button', { name: `Supprimer ${name}` }).click();
      await confirmDeletion(page, `Supprimer « ${name} » ?`);
      await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0);
    }
  });

  test('move an experience down and back up, reflected on the experience page (E4)', async ({ page }) => {
    await page.goto('/admin');
    // Wait for the table: the experiences load after the first render
    await expect(page.getByRole('button', { name: /^Descendre / }).first()).toBeVisible();
    const [first, second] = await jobsInTable(page);

    await page.getByRole('button', { name: `Descendre ${first}`, exact: true }).click();
    await expect.poll(() => jobsInTable(page).then((jobs) => jobs.slice(0, 2))).toEqual([second, first]);
    await page.goto('/experience/weborama');
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }).filter({ hasNotText: 'Contexte' }).first()).toContainText(second!);

    // Restore the order for the other specs (kept after a reload: saved on the server)
    await page.goto('/admin');
    await expect.poll(() => jobsInTable(page).then((jobs) => jobs.slice(0, 2))).toEqual([second, first]);
    await page.getByRole('button', { name: `Monter ${first}`, exact: true }).click();
    await expect.poll(() => jobsInTable(page).then((jobs) => jobs.slice(0, 2))).toEqual([first, second]);
  });
});

test.describe('Admin - companies', () => {
  test('edit an employer, reflected on its public page, then restore (C1)', async ({ page }) => {
    await openTab(page, 'Entreprises');
    const row = page.getByRole('row').filter({ hasText: 'Ipocamp' });
    await row.getByRole('button', { name: 'Modifier Ipocamp' }).click();
    const dialog = page.getByRole('dialog', { name: 'Modifier Ipocamp' });
    // Keep the real values to restore them
    const original = await dialog.getByLabel('Secteur').inputValue();
    const context = await dialog.getByLabel('Contexte').inputValue();
    await dialog.getByLabel('Secteur').fill('Secteur E2E');
    await dialog.getByLabel('Contexte').fill('Paragraphe E2E.\n\n- Point E2E');
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Secteur E2E');

    await page.goto('/experience/ipocamp');
    await expect(page.getByText('Secteur E2E')).toBeVisible();
    await expect(page.getByText('Paragraphe E2E.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Point E2E' })).toBeVisible();

    // Restore for the other specs
    await openTab(page, 'Entreprises');
    await row.getByRole('button', { name: 'Modifier Ipocamp' }).click();
    await dialog.getByLabel('Secteur').fill(original);
    await dialog.getByLabel('Contexte').fill(context);
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText(original);
  });
});

test.describe('Admin - projects', () => {
  test('create and delete a project, with its case study page (P1)', async ({ page }) => {
    await openTab(page, 'Projets');
    await page.getByRole('button', { name: 'Nouveau projet' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Titre du projet').fill('Projet E2E');
    await dialog.getByLabel("URL de l'image").fill('https://example.com/e2e.png');
    await dialog.getByLabel('URL GitHub').fill('https://github.com/example/e2e');
    await dialog.getByLabel('Description').fill('Créé par Playwright');
    await dialog.getByLabel('Type').fill('Projet de test');
    await dialog.getByLabel("Ce que j'ai fait (une réalisation par ligne)").fill('Écrire la spec\nLa faire passer');
    await dialog.getByRole('button', { name: 'Créer', exact: true }).click();

    const row = page.getByRole('row').filter({ hasText: 'Projet E2E' });
    await expect(row).toBeVisible();
    await expect(row.getByRole('link', { name: 'github.com/example/e2e' })).toHaveAttribute('href', 'https://github.com/example/e2e');

    // Case studies are switched off (CASE_STUDIES_ENABLED): no link to the public case study page.
    // When they come back, restore the visit of the case study from this link.
    await expect(row.getByRole('link', { name: 'Voir Projet E2E sur le site' })).toHaveCount(0);

    await page.goto('/projets');
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { level: 2, name: 'Projet E2E' }) });
    await expect(card).toBeVisible();
    await expect(card.getByText('Projet de test')).toBeVisible();
    await expect(card.getByRole('link', { name: 'Code source sur GitHub' })).toHaveAttribute('href', 'https://github.com/example/e2e');

    await openTab(page, 'Projets');
    await row.getByRole('button', { name: 'Supprimer Projet E2E' }).click();
    await confirmDeletion(page, 'Supprimer « Projet E2E » ?');
    await expect(row).toHaveCount(0);

    // Gone from the public site too
    await page.goto('/projets');
    await expect(page.getByRole('heading', { name: 'Projet E2E' })).toHaveCount(0);
  });

  test('the project whose GitHub URL is this repository shows the AI section, accessible and readable on a phone (V16)', async ({ page }) => {
    const created = await page.request.post('/api/projects', {
      data: { title: 'Ce portfolio', description: 'Ce site', projectImageUrl: 'http://localhost:3100/icon', githubUrl: 'https://github.com/Bnachate/Portfolio' },
    });
    expect(created.status()).toBe(201);
    const { id } = (await created.json()).data;
    try {
      await page.goto('/ia');
      const section = page.getByRole('article').filter({ hasText: 'Ce portfolio' }).getByRole('region', { name: "Travailler avec l'IA" });
      await expect(section).toBeInViewport();
      await expect(section.getByRole('list', { name: 'Skills utilisées' }).getByRole('listitem')).toHaveCount(8);
      await expect(section.getByRole('link', { name: '/implement-feature' })).toHaveAttribute('target', '_blank');
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      await page.setViewportSize({ width: 320, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    } finally {
      expect((await page.request.delete(`/api/projects/${id}`)).status()).toBe(200);
    }
  });

  test('a form left open in another tab cannot overwrite a newer save (P8)', async ({ page, context }) => {
    const created = await page.request.post('/api/projects', {
      data: { title: 'Projet concurrent', description: 'Version 1', projectImageUrl: 'https://example.com/c.png' },
    });
    expect(created.status()).toBe(201);
    const { id } = (await created.json()).data;

    // Tab A opens the form first
    await openTab(page, 'Projets');
    await page.getByRole('button', { name: 'Modifier Projet concurrent' }).click();
    const staleDialog = page.getByRole('dialog');
    await expect(staleDialog.getByLabel('Description')).toHaveValue('Version 1');

    // Tab B saves a new description
    const other = await context.newPage();
    await openTab(other, 'Projets');
    await other.getByRole('button', { name: 'Modifier Projet concurrent' }).click();
    await other.getByRole('dialog').getByLabel('Description').fill('Version 2');
    await other.getByRole('dialog').getByRole('button', { name: 'Mettre à jour' }).click();
    await expect(other.getByRole('dialog')).toBeHidden();

    // The public page shows it at once (the cache was expired by the save)
    await other.goto('/projets');
    await expect(other.getByRole('article').filter({ hasText: 'Projet concurrent' })).toContainText('Version 2');

    // Tab A, still showing version 1, changes another field: refused, version 2 is kept
    await staleDialog.getByLabel('URL de démo').fill('https://example.com/demo');
    await staleDialog.getByRole('button', { name: 'Mettre à jour' }).click();
    await expect(staleDialog.getByRole('alert')).toContainText('Ce projet a été modifié entre-temps');
    await other.reload();
    await expect(other.getByRole('article').filter({ hasText: 'Projet concurrent' })).toContainText('Version 2');

    await other.close();
    expect((await page.request.delete(`/api/projects/${id}`)).status()).toBe(200);
  });
});

test.describe('Admin - skill domains', () => {
  test('create a domain, give it a tag, see it on /competences, then delete it (D1, D2, D4)', async ({ page }) => {
    await openTab(page, 'Domaines');
    await page.getByLabel('Nom du nouveau domaine').fill('Domaine E2E');
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await expect(page.getByRole('cell', { name: 'Domaine E2E', exact: true })).toBeVisible();

    // Docker (used by a seeded experience) moves to the new domain
    await openTab(page, 'Tags');
    await page.getByLabel('Domaine de Docker').selectOption('Domaine E2E');
    await expect(selectedDomain(page, 'Docker')).toHaveText('Domaine E2E');

    await page.goto('/competences');
    const section = page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Domaine E2E' }) });
    await expect(section.getByText('Docker', { exact: true })).toBeVisible();

    // Restore Docker, then delete the domain
    await openTab(page, 'Tags');
    await page.getByLabel('Domaine de Docker').selectOption('Outils de livraison');
    await expect(selectedDomain(page, 'Docker')).toHaveText('Outils de livraison');
    await openTab(page, 'Domaines');
    await page.getByRole('button', { name: 'Supprimer Domaine E2E' }).click();
    await confirmDeletion(page, 'Supprimer « Domaine E2E » ?');
    await expect(page.getByRole('cell', { name: 'Domaine E2E', exact: true })).toHaveCount(0);

    await page.goto('/competences');
    await expect(page.getByRole('heading', { name: 'Domaine E2E' })).toHaveCount(0);
  });

  test('reorder the domains, reflected on /competences, then restore (D3)', async ({ page }) => {
    await openTab(page, 'Domaines');
    await expect(page.getByRole('cell', { name: 'Front-end', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Descendre Front-end' }).click();
    await expect(page.getByRole('button', { name: 'Monter Front-end' })).toBeEnabled();

    await page.goto('/competences');
    const headings = page.getByRole('main').getByRole('heading', { level: 2 });
    await expect(headings.nth(0)).toHaveText('Tests, qualité et design');
    await expect(headings.nth(1)).toHaveText('Front-end');

    await openTab(page, 'Domaines');
    await page.getByRole('button', { name: 'Monter Front-end' }).click();
    await expect(page.getByRole('button', { name: 'Monter Front-end' })).toBeDisabled();
  });
});

test.describe('Admin - tags', () => {
  test('create with a domain, rename and delete a tag (T1, T4, T5)', async ({ page }) => {
    await openTab(page, 'Tags');
    await page.getByLabel('Nom du nouveau tag').fill('Cypress');
    await page.getByLabel('Domaine du nouveau tag').selectOption('Tests, qualité et design');
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await expect(page.getByRole('cell', { name: 'Cypress', exact: true })).toBeVisible();
    await expect(selectedDomain(page, 'Cypress')).toHaveText('Tests, qualité et design');

    // The domain is saved as soon as it is picked (kept after a reload)
    await page.getByLabel('Domaine de Cypress').selectOption('Outils de livraison');
    await openTab(page, 'Tags');
    await expect(selectedDomain(page, 'Cypress')).toHaveText('Outils de livraison');

    await page.getByLabel('Rechercher un tag').fill('cypr');
    await expect(page.getByRole('row')).toHaveCount(2); // header + Cypress

    await page.getByRole('button', { name: 'Renommer Cypress' }).click();
    await page.getByLabel('Nouveau nom pour Cypress').fill('Puppeteer');
    await page.getByLabel('Nouveau nom pour Cypress').press('Enter');
    await page.getByLabel('Rechercher un tag').fill('');
    await expect(page.getByRole('cell', { name: 'Puppeteer', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Supprimer Puppeteer' }).click();
    await confirmDeletion(page, 'Supprimer « Puppeteer » ?');
    await expect(page.getByRole('cell', { name: 'Puppeteer', exact: true })).toHaveCount(0);
  });

  test('a used tag shows its usage and warns before deletion (T3)', async ({ page }) => {
    await openTab(page, 'Tags');
    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Java', exact: true }) });
    await expect(row).toContainText('expérience');

    await row.getByRole('button', { name: 'Supprimer Java', exact: true }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Supprimer « Java » ?' });
    await expect(confirm).toBeVisible();
    await expect(confirm).toHaveAccessibleDescription(/Il sera retiré de .*expérience/);
    // Focus is on the safe answer: Enter would keep the tag
    await expect(confirm.getByRole('button', { name: 'Non' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(confirm).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Supprimer Java', exact: true })).toBeVisible();
  });
});

test.describe('Admin - hero', () => {
  test('editing the hero updates the public site (H1, H2)', async ({ page }) => {
    await openTab(page, 'Hero');
    const subtitle = page.getByLabel('Sous-titre');
    const original = await subtitle.inputValue();
    const preview = page.getByRole('complementary', { name: 'Aperçu' });

    await subtitle.fill('Sous-titre modifié par Playwright');
    await expect(preview).toContainText('Sous-titre modifié par Playwright');
    // Turning the availability indicator off hides it from the preview and the home page
    await page.getByRole('switch', { name: 'Afficher le voyant de disponibilité' }).click();
    await expect(preview).not.toContainText('Ouvert aux opportunités');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Enregistré : les modifications sont en ligne.')).toBeVisible();

    await page.goto('/');
    await expect(page.getByText('Sous-titre modifié par Playwright')).toBeVisible();
    await expect(page.getByText('Ouvert aux opportunités, Île-de-France')).toHaveCount(0);

    // Restore the original hero for the other specs
    await openTab(page, 'Hero');
    await page.getByLabel('Sous-titre').fill(original);
    await page.getByRole('switch', { name: 'Afficher le voyant de disponibilité' }).click();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Enregistré : les modifications sont en ligne.')).toBeVisible();
  });
});

test.describe('Admin - contact messages', () => {
  test('a visitor message is listed, read, marked as done and deleted (M1, M2, M3)', async ({ page, browser }) => {
    // The visitor sends the message from a separate, logged-out browser context
    const visitor = await browser.newContext();
    const visitorPage = await visitor.newPage();
    await visitorPage.goto('/contact');
    await visitorPage.getByLabel('Nom').fill('Grace Hopper');
    await visitorPage.getByLabel('E-mail').fill('grace@example.com');
    await visitorPage.getByLabel('Sujet').fill('E2E - question');
    await visitorPage.getByLabel('Message').fill('Un message pour la boîte de réception.');
    await visitorPage.getByRole('button', { name: /Envoyer le message/ }).click();
    await expect(visitorPage.getByText('Message envoyé !')).toBeVisible();
    await visitor.close();

    await openTab(page, 'Messages');
    const messages = page.getByRole('list', { name: 'Messages reçus' });
    const item = messages.getByRole('button', { name: /Grace Hopper/ });
    await expect(item).toContainText('E2E - question');
    // Unread messages are announced and counted on the tab
    await expect(item).toHaveAccessibleName(/^Nouveau message : Grace Hopper/);
    await expect(page.getByRole('tab', { name: /Messages \d+ non lus?/ })).toBeVisible();

    // Opening marks it as read, next to the list
    await item.click();
    const message = page.getByRole('article', { name: 'Message de Grace Hopper' });
    await expect(message).toContainText('Un message pour la boîte de réception.');
    await expect(message.getByText('Lu', { exact: true })).toBeVisible();
    await expect(item).not.toHaveAccessibleName(/Nouveau message/);
    await expect(message.getByRole('link', { name: 'Répondre par e-mail' })).toHaveAttribute('href', /^mailto:grace@example\.com\?subject=/);

    await message.getByRole('button', { name: 'Marquer comme traité' }).click();
    await expect(message.getByText('Traité', { exact: true })).toBeVisible();

    // The "unread" filter hides it
    await page.getByRole('button', { name: /^Non lus/ }).click();
    await expect(item).toHaveCount(0);
    await page.getByRole('button', { name: 'Tous' }).click();

    await item.click();
    await message.getByRole('button', { name: 'Supprimer' }).click();
    await confirmDeletion(page, 'Supprimer ce message ?');
    await expect(item).toHaveCount(0);
  });
});
