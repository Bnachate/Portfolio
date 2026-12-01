// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SiteHeader } from '@/app/components/site/SiteHeader';
import { SiteFooter } from '@/app/components/site/SiteFooter';
import { buildSkillGroups, currentExperience, experienceSummary, toBulletPoints } from '@/app/components/site/data';
import Home from '@/app/page';
import ProjectsPage from '@/app/projets/page';
import ProjectPage from '@/app/projets/[id]/page';
import ExperiencePage from '@/app/experience/page';
import EmployerPage from '@/app/experience/[slug]/page';
import SkillsPage from '@/app/competences/page';
import ContactPage from '@/app/contact/page';
import LegalNoticePage from '@/app/mentions-legales/page';
import NotFound from '@/app/not-found';
import { AI_SECTION_ID, AI_STEPS, REPO_URL, isThisSite } from '@/app/config/ai';
import sitemap from '@/app/sitemap';
import { getPublicHero } from '@/server/services/hero';
import { findProject, listProjects } from '@/server/services/projects';
import { findEmployer, listEmployers, listExperiences, type EmployerDTO } from '@/server/services/experiences';
import { listTags } from '@/server/services/tags';
import { listSkillDomains } from '@/server/services/skill-domains';
import { getContentDates, getEmployerDates, getProjectDates } from '@/server/services/sitemap';
import type { SkillDomain, TagWithDomain } from '@/app/types/api';
import type { ExperienceDTO } from '@/server/services/experiences';
import type { ProjectDTO } from '@/server/services/projects';

// Pages are server components reading the database through these services
vi.mock('@/server/services/hero', () => ({ getPublicHero: vi.fn() }));
vi.mock('@/server/services/projects', () => ({ listProjects: vi.fn(), findProject: vi.fn() }));
vi.mock('@/server/services/experiences', () => ({ listExperiences: vi.fn(), listEmployers: vi.fn(), findEmployer: vi.fn() }));
vi.mock('@/server/services/tags', () => ({ listTags: vi.fn() }));
vi.mock('@/server/services/skill-domains', () => ({ listSkillDomains: vi.fn() }));
vi.mock('@/server/services/sitemap', () => ({
  getContentDates: vi.fn(async () => ({ hero: null, experiences: null, companies: null, projects: null, tags: null, skillDomains: null })),
  getEmployerDates: vi.fn(async () => [{ slug: 'weborama', updatedAt: new Date('2026-11-02T10:00:00Z') }]),
  getProjectDates: vi.fn(async () => [{ id: 7, updatedAt: new Date('2026-11-01T10:00:00Z') }]),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));
// Case study pages: on by default in these tests (the code stays covered), switched off per test
const flags = vi.hoisted(() => ({ caseStudies: true }));
vi.mock('@/app/config/content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/app/config/content')>()),
  get CASE_STUDIES_ENABLED() {
    return flags.caseStudies;
  },
}));

const HERO = {
  title: 'Développeur Full-Stack',
  subtitle: "6 ans d'expérience",
  description: 'Bonjour',
  primaryButtonText: 'Me contacter',
  primaryButtonUrl: '/contact',
  secondaryButtonText: 'Voir mes projets',
  secondaryButtonUrl: '/projets',
  githubUrl: 'https://github.com/someone',
  linkedinUrl: 'https://www.linkedin.com/in/someone/',
  availabilityEnabled: true,
  availabilityText: 'Ouvert aux opportunités, Île-de-France',
};

// Display order comes from the database: "API et données" first here
const DOMAINS: SkillDomain[] = [
  { id: 7, name: 'API et données', position: 0 },
  { id: 3, name: 'Front-end', position: 1 },
  { id: 9, name: 'Mobile', position: 2 },
];

const TAGS: TagWithDomain[] = [
  { id: 1, name: 'Vue.js', domainId: 3 },
  { id: 2, name: 'React', domainId: 3 },
  { id: 3, name: 'Node.js', domainId: 7 },
  { id: 4, name: 'Cobol', domainId: null },
  { id: 5, name: 'Unused', domainId: 3 },
];

const EXPERIENCES: ExperienceDTO[] = [
  {
    id: 10,
    job: 'Développeur Full-Stack',
    company: 'Weborama',
    companyId: 1,
    companySlug: 'weborama', companyLogoUrl: null,
    description: '• Conception des API\n• Revues de code',
    startDate: '2026-01-01',
    endDate: null,
    position: 0,
    tags: [{ id: 1, name: 'Vue.js' }, { id: 3, name: 'Node.js' }],
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 11,
    job: 'Développeur React',
    company: 'Ipocamp',
    companyId: 2,
    companySlug: 'ipocamp', companyLogoUrl: null,
    description: 'Applications React',
    startDate: '2021-04-01',
    endDate: '2023-01-01',
    position: 1,
    tags: [{ id: 2, name: 'React' }, { id: 3, name: 'Node.js' }],
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const EMPLOYERS: EmployerDTO[] = [
  {
    id: 1,
    name: 'Weborama',
    slug: 'weborama',
    sector: 'AdTech · Data marketing',
    websiteUrl: 'https://www.weborama.com/', logoUrl: null,
    context: "Weborama est une entreprise d’AdTech.\n\nRéférent Front-End au sein d’une équipe incluant :\n- un Scrum Master\n- 2 développeurs Front-End",
    startDate: '2026-01-01',
    endDate: null,
    experiences: [EXPERIENCES[0]!],
  },
  {
    id: 2,
    name: 'Ipocamp',
    slug: 'ipocamp',
    sector: null,
    websiteUrl: null, logoUrl: null,
    context: null,
    startDate: '2021-04-01',
    endDate: '2023-01-01',
    experiences: [EXPERIENCES[1]!],
  },
];

const emptyCaseStudy = { kind: null, scope: null, role: null, context: null, achievements: null, results: null };
const PROJECT: ProjectDTO = {
  id: 7,
  title: 'Portfolio Next.js',
  description: 'Ce site',
  projectImageUrl: 'https://example.com/shot.png',
  githubUrl: 'https://github.com/x/portfolio',
  demoUrl: null,
  position: 0,
  ...emptyCaseStudy,
  tags: [{ id: 4, name: 'Cobol' }],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

beforeEach(() => {
  flags.caseStudies = true;
  vi.mocked(getPublicHero).mockResolvedValue({ ...HERO });
  vi.mocked(listProjects).mockResolvedValue([{ ...PROJECT }]);
  vi.mocked(findProject).mockResolvedValue({ ...PROJECT });
  vi.mocked(listExperiences).mockResolvedValue(EXPERIENCES.map((e) => ({ ...e })));
  vi.mocked(listEmployers).mockResolvedValue(EMPLOYERS.map((e) => ({ ...e })));
  vi.mocked(findEmployer).mockImplementation(async (slug) => EMPLOYERS.find((e) => e.slug === slug) ?? null);
  vi.mocked(listTags).mockResolvedValue(TAGS.map((t) => ({ ...t })));
  vi.mocked(listSkillDomains).mockResolvedValue(DOMAINS.map((d) => ({ ...d })));
});

const noContactDetails = (container: HTMLElement) => {
  expect(container.querySelector('a[href^="mailto:"], a[href^="tel:"]')).toBeNull();
  expect(container.textContent).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}|\+33/i);
};

describe('SiteHeader', () => {
  it('links every page and the admin, marks the current one and offers the CV', () => {
    render(<SiteHeader current="experience" />);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    const hrefs = within(nav).getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/', '/projets', '/experience', '/competences', '/contact', '/admin', '/CV_Brahim_Nachate_Developpeur_Full-Stack.pdf']);
    expect(within(nav).getByRole('link', { name: 'Expérience' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Accueil' })).not.toHaveAttribute('aria-current');
  });

  it('folds the navigation behind a "Menu" button that controls it', async () => {
    render(<SiteHeader current="home" />);
    const menu = screen.getByRole('button', { name: 'Menu' });
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(menu).toHaveAttribute('aria-controls', nav.id);
    expect(menu).toHaveAttribute('aria-expanded', 'false');

    const user = userEvent.setup();
    await user.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    await user.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu with Escape (focus back on the button), a link or a click outside', async () => {
    render(
      <>
        <SiteHeader current="home" />
        <p>Contenu de la page</p>
      </>,
    );
    const menu = screen.getByRole('button', { name: 'Menu' });
    const user = userEvent.setup();

    await user.click(menu);
    await user.tab();
    await user.keyboard('{Escape}');
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(menu).toHaveFocus();

    await user.click(menu);
    await user.click(screen.getByRole('link', { name: 'Projets' }));
    expect(menu).toHaveAttribute('aria-expanded', 'false');

    await user.click(menu);
    await user.click(screen.getByText('Contenu de la page'));
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('SiteFooter', () => {
  it('leads to the contact form and the admin, never shows an email address', () => {
    const { container } = render(<SiteFooter links={HERO} />);
    expect(screen.getByRole('link', { name: 'Écrire à Brahim' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', HERO.githubUrl);
    noContactDetails(container);
  });
});

describe('Home page', () => {
  it('shows the hero with its availability indicator and buttons', async () => {
    const { container } = render(await Home());
    expect(screen.getByRole('heading', { level: 1, name: HERO.title })).toBeInTheDocument();
    expect(screen.getByText(HERO.availabilityText)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Me contacter' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'Voir mes projets' })).toHaveAttribute('href', '/projets');
    expect(container.querySelector('script[type="application/ld+json"]')).not.toBeNull();
    noContactDetails(container);
  });

  it('hides the availability indicator when it is turned off', async () => {
    vi.mocked(getPublicHero).mockResolvedValue({ ...HERO, availabilityEnabled: false });
    render(await Home());
    expect(screen.queryByText(HERO.availabilityText)).not.toBeInTheDocument();
  });

  it('summarizes each page in its tile and shows the current position', async () => {
    render(await Home());
    const tiles = screen.getByRole('region', { name: 'Pages du portfolio' });
    expect(within(tiles).getByRole('link', { name: /1 projet\s*Projets/ })).toHaveAttribute('href', '/projets');
    expect(within(tiles).getByText(/2 postes, 2021 à \d{4}/)).toBeInTheDocument();
    expect(within(tiles).getByText('3 domaines')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Développeur Full-Stack' })).toBeInTheDocument();
    expect(screen.getByText('Conception des API')).toBeInTheDocument();
  });
});

describe('Projects page', () => {
  it('lists projects, without any placeholder text while the case study is empty', async () => {
    render(await ProjectsPage());
    const article = screen.getByRole('heading', { level: 2, name: PROJECT.title }).closest('article')!;
    expect(article).not.toHaveTextContent(/lorem|ipsum|dolor/i);
    expect(within(article).getByRole('link', { name: /Lire l'étude de cas/ })).toHaveAttribute('href', '/projets/7');
    expect(within(article).getByRole('link', { name: 'Code source sur GitHub' })).toHaveAttribute('href', PROJECT.githubUrl);
    expect(within(article).queryByRole('link', { name: 'Voir la démo' })).not.toBeInTheDocument();
  });

  it('shows the intro on the left and each "•" point as a "label | text" row on the right', async () => {
    vi.mocked(listProjects).mockResolvedValue([
      {
        ...PROJECT,
        kind: 'Projet personnel',
        scope: 'Full-stack',
        description: 'Ce site : un portfolio full-stack.\n• Back-end : route handlers Next.js\n• Sécurité : session JWT\n• Déploiement continu sur Vercel',
      },
    ]);
    render(await ProjectsPage());
    const article = screen.getByRole('heading', { level: 2, name: PROJECT.title }).closest('article')!;
    expect(within(article).getByText('Projet personnel · Full-stack')).toBeInTheDocument();
    expect(within(article).getByText('Ce site : un portfolio full-stack.').tagName).toBe('P');
    const rows = within(within(article).getByRole('list', { name: `Détails techniques de ${PROJECT.title}` })).getAllByRole('listitem');
    // The label is split from the text (capitalized); a line without a short label keeps its whole text
    expect(rows.map((li) => [...li.children].map((child) => child.textContent))).toEqual([
      ['Back-end', 'Route handlers Next.js'],
      ['Sécurité', 'Session JWT'],
      ['Déploiement continu sur Vercel'],
    ]);
    // The bullet character itself is not shown
    expect(article).not.toHaveTextContent('•');
  });

  it('leaves out the details column when the description has no points', async () => {
    render(await ProjectsPage());
    const article = screen.getByRole('heading', { level: 2, name: PROJECT.title }).closest('article')!;
    expect(within(article).queryByRole('list', { name: /Détails techniques/ })).not.toBeInTheDocument();
    expect(within(article).getByText('Ce site')).toBeInTheDocument();
  });

  it('hides the case study button while the case studies are switched off', async () => {
    flags.caseStudies = false;
    render(await ProjectsPage());
    const article = screen.getByRole('heading', { level: 2, name: PROJECT.title }).closest('article')!;
    expect(within(article).queryByRole('link', { name: /Lire l'étude de cas/ })).not.toBeInTheDocument();
    expect(within(article).getByRole('link', { name: 'Code source sur GitHub' })).toBeInTheDocument();
  });

  it('announces upcoming projects when there are none', async () => {
    vi.mocked(listProjects).mockResolvedValue([]);
    render(await ProjectsPage());
    expect(screen.getByText('Les projets arrivent bientôt.')).toBeInTheDocument();
  });
});

describe('Case study page', () => {
  const page = async (id: string) => ProjectPage({ params: Promise.resolve({ id }) });

  it('leaves out the empty case study fields, never showing placeholder text', async () => {
    const { container } = render(await page('7'));
    expect(screen.getByRole('heading', { level: 1, name: PROJECT.title })).toBeInTheDocument();
    for (const title of ['Contexte', "Ce que j'ai fait", 'Résultats']) {
      expect(screen.queryByRole('heading', { level: 2, name: title })).not.toBeInTheDocument();
    }
    expect(screen.queryByText('Type')).not.toBeInTheDocument();
    expect(screen.queryByText('Rôle')).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent(/lorem|ipsum|dolor/i);
  });

  it('shows the written case study, one achievement per line', async () => {
    vi.mocked(findProject).mockResolvedValue({
      ...PROJECT,
      kind: 'Projet personnel',
      role: 'Conception et développement',
      context: 'Mon portfolio',
      achievements: 'API REST\nTests Playwright',
      results: '96 % de couverture',
    });
    render(await page('7'));
    expect(screen.getByText('Projet personnel')).toBeInTheDocument();
    expect(screen.getByText('Mon portfolio')).toBeInTheDocument();
    expect(screen.getByText('Tests Playwright').tagName).toBe('LI');
    expect(screen.getByRole('heading', { level: 2, name: 'Résultats' })).toBeInTheDocument();
  });

  it('redirects to the home page while the case studies are switched off', async () => {
    flags.caseStudies = false;
    await expect(page('7')).rejects.toThrow('NEXT_REDIRECT /');
    expect(findProject).not.toHaveBeenCalledWith(7);
  });

  it('answers "not found" for an unknown or invalid id', async () => {
    vi.mocked(findProject).mockResolvedValue(null);
    await expect(page('999')).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(page('abc')).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('sitemap', () => {
  it('lists the case study pages only when they are published', async () => {
    const urls = async () => (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(await urls()).toContain('/projets/7');
    flags.caseStudies = false;
    expect(await urls()).toEqual(['/', '/projets', '/experience', '/competences', '/contact', '/mentions-legales', '/experience/weborama']);
  });

  it('dates each page with the latest change of what it shows', async () => {
    const day = (d: number) => new Date(`2026-11-${String(d).padStart(2, '0')}T10:00:00Z`);
    vi.mocked(getContentDates).mockResolvedValueOnce({ hero: day(1), experiences: day(5), companies: day(6), projects: day(3), tags: day(2), skillDomains: day(9) });
    const entries = await sitemap();
    const lastmod = (path: string) => entries.find((e) => new URL(e.url).pathname === path)?.lastModified;
    expect(lastmod('/')).toEqual(day(9));
    expect(lastmod('/projets')).toEqual(day(3));
    // Cards: companies and positions, no tags any more
    expect(lastmod('/experience')).toEqual(day(6));
    expect(lastmod('/competences')).toEqual(day(9));
    expect(lastmod('/contact')).toBeUndefined();
    expect(lastmod('/projets/7')).toEqual(new Date('2026-11-01T10:00:00Z'));
    expect(lastmod('/experience/weborama')).toEqual(new Date('2026-11-02T10:00:00Z'));
  });

  it('still lists every page, without dates, when the database fails', async () => {
    vi.mocked(getContentDates).mockRejectedValueOnce(new Error('down'));
    vi.mocked(getProjectDates).mockRejectedValueOnce(new Error('down'));
    vi.mocked(getEmployerDates).mockRejectedValueOnce(new Error('down'));
    const entries = await sitemap();
    expect(entries.map((e) => new URL(e.url).pathname)).toEqual(['/', '/projets', '/experience', '/competences', '/contact', '/mentions-legales']);
    expect(entries.every((e) => e.lastModified === undefined)).toBe(true);
  });
});

describe('Experience page', () => {
  it('shows one card per employer, leading to its page, then the education', async () => {
    render(await ExperiencePage());
    const cards = within(screen.getByRole('region', { name: 'Entreprises' })).getAllByRole('link');
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(['/experience/weborama', '/experience/ipocamp']);
    expect(within(cards[0]!).getByRole('heading', { level: 2, name: 'Weborama' })).toBeInTheDocument();
    expect(cards[0]).toHaveTextContent('AdTech · Data marketing');
    expect(cards[0]).toHaveTextContent('En poste');
    expect(cards[0]).toHaveTextContent('Développeur Full-Stack');
    expect(cards[1]).toHaveTextContent('Avr. 2021 - Janv. 2023');
    expect(cards[1]).not.toHaveTextContent('En poste');
    // The missions are on the employer page, not on the list
    expect(screen.queryByText('Revues de code')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Formation' })).toBeInTheDocument();
    expect(screen.getByText('Coding Academy by Epitech Paris')).toBeInTheDocument();
  });

  it('says the timeline is coming when there is no position yet', async () => {
    vi.mocked(listEmployers).mockResolvedValue([]);
    render(await ExperiencePage());
    expect(screen.getByText('Le parcours arrive bientôt.')).toBeInTheDocument();
  });
});

describe('Company logos on the public pages', () => {
  it('shows each employer logo, or its initials, on the cards, its page and the home page', async () => {
    vi.mocked(listEmployers).mockResolvedValue(EMPLOYERS.map((e) => ({ ...e, logoUrl: e.slug === 'weborama' ? '/logos/weborama.png' : null })));
    const { unmount } = render(await ExperiencePage());
    const cards = within(screen.getByRole('region', { name: 'Entreprises' })).getAllByRole('link');
    expect(within(cards[0]!).getByTestId('company-logo').querySelector('img')).toHaveAttribute('src', '/logos/weborama.png');
    expect(within(cards[1]!).getByTestId('company-logo')).toHaveTextContent('I');
    // The card is still named by the company, not by an image
    expect(within(cards[0]!).getByRole('heading', { level: 2, name: 'Weborama' })).toBeInTheDocument();
    unmount();

    vi.mocked(findEmployer).mockResolvedValue({ ...EMPLOYERS[0]!, logoUrl: '/logos/weborama.png' });
    const employer = render(await EmployerPage({ params: Promise.resolve({ slug: 'weborama' }) }));
    expect(screen.getByTestId('company-logo').querySelector('img')).toHaveAttribute('src', '/logos/weborama.png');
    employer.unmount();

    vi.mocked(listExperiences).mockResolvedValue(EXPERIENCES.map((e) => ({ ...e, companyLogoUrl: e.company === 'Weborama' ? '/logos/weborama.png' : null })));
    render(await Home());
    expect(screen.getByTestId('company-logo').querySelector('img')).toHaveAttribute('src', '/logos/weborama.png');
  });
});

describe('Employer page', () => {
  const page = (slug: string) => EmployerPage({ params: Promise.resolve({ slug }) });

  it('shows the context, then each position with its missions and technologies', async () => {
    render(await page('weborama'));
    expect(screen.getByRole('heading', { level: 1, name: 'Weborama' })).toBeInTheDocument();
    expect(screen.getByText('AdTech · Data marketing')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: "Fil d'Ariane" })).toHaveTextContent('Expérience/Weborama');
    // Context: paragraphs and the team as a list
    expect(screen.getByRole('heading', { level: 2, name: 'Contexte' })).toBeInTheDocument();
    expect(screen.getByText('Weborama est une entreprise d’AdTech.').tagName).toBe('P');
    expect(screen.getByText('un Scrum Master').tagName).toBe('LI');
    // Position
    expect(screen.getByRole('heading', { level: 2, name: 'Poste actuel : Développeur Full-Stack' })).toBeInTheDocument();
    expect(screen.getByText('Revues de code').tagName).toBe('LI');
    expect(screen.getByRole('list', { name: 'Technologies : Développeur Full-Stack' })).toHaveTextContent('Vue.js');
    const site = screen.getByRole('link', { name: 'weborama.com' });
    expect(site).toHaveAttribute('href', 'https://www.weborama.com/');
    expect(site).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('leaves out the context and the website when they are not written yet', async () => {
    render(await page('ipocamp'));
    expect(screen.queryByRole('heading', { level: 2, name: 'Contexte' })).not.toBeInTheDocument();
    expect(screen.queryByText('Site')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Développeur React' })).toBeInTheDocument();
  });

  it('answers 404 for an unknown or malformed slug, without querying malformed ones', async () => {
    await expect(page('inconnue')).rejects.toThrow('NEXT_NOT_FOUND');
    vi.mocked(findEmployer).mockClear();
    await expect(page('../admin')).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(page('Weborama')).rejects.toThrow('NEXT_NOT_FOUND');
    expect(findEmployer).not.toHaveBeenCalled();
  });
});

describe('Skills page', () => {
  it('groups used skills by the domains of the database, in their order', async () => {
    render(await SkillsPage());
    const headings = within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    // Empty domains ("Mobile") are hidden; "Autres" comes last
    expect(headings).toEqual(['API et données', 'Front-end', 'Autres', 'Langues']);
    const frontEnd = screen.getByRole('heading', { level: 2, name: 'Front-end' }).closest('section')!;
    expect(within(frontEnd).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Vue.js', 'React']);
    // Every skill looks the same for now: no legend, no current / previous wording
    expect(screen.queryByText(/poste actuel|poste précédent/)).not.toBeInTheDocument();
    // Tags used nowhere are not shown; tags without a domain go to "Autres"
    expect(screen.queryByText('Unused')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Autres' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Langues' })).toBeInTheDocument();
  });
});

describe('Contact page', () => {
  it('offers the form and online profiles, never an email or a phone number', async () => {
    const { container } = render(await ContactPage());
    expect(screen.getByRole('form', { name: 'Formulaire de contact' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Restons en contact' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'LinkedIn' })[0]).toHaveAttribute('href', HERO.linkedinUrl);
    noContactDetails(container);
  });

  it('says how long messages are kept and links to the legal notice', async () => {
    render(await ContactPage());
    expect(screen.getByText(/supprimé au bout de 12 mois/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'mentions légales' })).toHaveAttribute('href', '/mentions-legales');
  });
});

describe('AI section of the portfolio project', () => {
  const thisSite = { ...PROJECT, githubUrl: REPO_URL };

  it('lists each step with its command, linked to its source for the skills of the repository', async () => {
    vi.mocked(listProjects).mockResolvedValue([thisSite]);
    const { container } = render(await ProjectsPage());
    const section = screen.getByRole('region', { name: "Travailler avec l'IA" });
    expect(within(section).getByRole('heading', { level: 3, name: "Travailler avec l'IA" })).toBeInTheDocument();
    const rows = within(screen.getByRole('list', { name: 'Skills utilisées' })).getAllByRole('listitem');
    expect(rows).toHaveLength(AI_STEPS.length);
    AI_STEPS.forEach(({ need, command, skill, text }, i) => {
      expect(rows[i]).toHaveTextContent(need);
      expect(rows[i]).toHaveTextContent(text);
      const link = within(rows[i]!).queryByRole('link', { name: command });
      if (skill) expect(link).toHaveAttribute('href', `${REPO_URL}/blob/main/.claude/skills/${skill}/SKILL.md`);
      else expect(link).toBeNull();
    });
    noContactDetails(container);
  });

  it('only links skills that exist in the repository', () => {
    for (const { skill, command } of AI_STEPS) {
      if (!skill) continue;
      expect(command).toBe(`/${skill}`);
      expect(existsSync(path.join(process.cwd(), '.claude', 'skills', skill, 'SKILL.md')), skill).toBe(true);
    }
  });

  it('shows under this very site only, and nowhere in the menu or the footer', async () => {
    vi.mocked(listProjects).mockResolvedValue([thisSite, { ...PROJECT, id: 8, title: 'Autre', githubUrl: 'https://github.com/x/autre' }]);
    render(await ProjectsPage());
    const sections = screen.getAllByRole('region', { name: "Travailler avec l'IA" });
    expect(sections).toHaveLength(1);
    expect(sections[0]!.closest('article')).toContainElement(screen.getByRole('heading', { level: 2, name: PROJECT.title }));
    expect(sections[0]).toHaveAttribute('id', AI_SECTION_ID);
    for (const name of ['Navigation principale', 'Liens du pied de page']) {
      expect(within(screen.getByRole('navigation', { name })).queryByRole('link', { name: /IA/ })).toBeNull();
    }
  });

  it('the old /ia address leads to the section', async () => {
    const { default: nextConfig } = await import('@/next.config');
    expect(await nextConfig.redirects!()).toEqual([{ source: '/ia', destination: `/projets#${AI_SECTION_ID}`, permanent: false }]);
  });

  it('recognizes the repository whatever the case or the ending', () => {
    expect(['https://github.com/bnachate/portfolio/', `${REPO_URL}.git`, REPO_URL].every(isThisSite)).toBe(true);
    expect([null, '', 'https://github.com/Bnachate', `${REPO_URL}-2`].some(isThisSite)).toBe(false);
  });
});

describe('404 page', () => {
  it('says the page does not exist, in French, and leads back to the site', async () => {
    const { container } = render(await NotFound());
    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByText('Erreur 404')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Retour à l'accueil" })).toHaveAttribute('href', '/');
    const suggestions = within(screen.getByRole('navigation', { name: 'Pages du site' })).getAllByRole('link');
    expect(suggestions.map((link) => link.getAttribute('href'))).toEqual(['/projets', '/experience', '/competences', '/contact']);
    expect(screen.getByRole('navigation', { name: 'Liens du pied de page' })).toBeInTheDocument();
    // No page of the menu is marked as the current one
    expect(container.querySelector('[aria-current="page"]')).toBeNull();
    noContactDetails(container);
  });

  it('still renders, without the footer links, when the database is down', async () => {
    vi.mocked(getPublicHero).mockRejectedValueOnce(new Error('database down'));
    render(await NotFound());
    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Liens du pied de page' })).not.toBeInTheDocument();
  });
});

describe('Legal notice page', () => {
  afterEach(() => {
    delete process.env.RESEND_API_KEY;
  });

  it('names the publisher and the hosts, states the retention periods, and shows no contact details', async () => {
    const { container } = render(await LegalNoticePage());
    expect(screen.getByRole('heading', { level: 1, name: 'Mentions légales' })).toBeInTheDocument();
    for (const title of ['Éditeur', 'Hébergement', 'Données personnelles', 'Propriété intellectuelle']) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
    expect(container).toHaveTextContent(/Brahim Nachate, particulier/);
    expect(container).toHaveTextContent(/Vercel Inc\., 440 N Barranca Ave #4133, Covina, CA 91723/);
    expect(container).toHaveTextContent(/supprimés automatiquement au bout de 12 mois/);
    expect(container).toHaveTextContent(/au plus 24 heures/);
    expect(screen.getByRole('link', { name: 'CNIL' })).toHaveAttribute('href', 'https://www.cnil.fr/fr/plaintes');
    noContactDetails(container);
  });

  it('mentions Resend only when email notifications are switched on', async () => {
    const { unmount } = render(await LegalNoticePage());
    expect(screen.queryByText(/Resend/)).not.toBeInTheDocument();
    unmount();
    process.env.RESEND_API_KEY = 're_test';
    render(await LegalNoticePage());
    expect(screen.getByText(/via le service Resend/)).toBeInTheDocument();
  });

  it('is linked from every footer', () => {
    render(<SiteFooter links={HERO} />);
    expect(within(screen.getByRole('navigation', { name: 'Liens du pied de page' })).getByRole('link', { name: 'Mentions légales' })).toHaveAttribute(
      'href',
      '/mentions-legales',
    );
  });
});

describe('page data helpers', () => {
  it('summarizes the experiences and picks the current one', () => {
    expect(experienceSummary(EXPERIENCES, new Date(2026, 10, 25))).toBe('2 postes, 2021 à 2026');
    expect(experienceSummary([])).toBe('Bientôt');
    expect(currentExperience(EXPERIENCES)?.id).toBe(10);
    expect(currentExperience([])).toBeNull();
  });

  it('turns description lines into bullet points', () => {
    expect(toBulletPoints('• Un\n- Deux\n\n* Trois\r\nQuatre')).toEqual(['Un', 'Deux', 'Trois', 'Quatre']);
  });

  it('builds skill groups in domain order, most important skill first, still knowing the current ones', () => {
    const groups = buildSkillGroups(DOMAINS, TAGS, EXPERIENCES, [PROJECT]);
    expect(groups.map((g) => g.title)).toEqual(['API et données', 'Front-end', 'Autres']);
    // Vue.js comes before React by importance, not alphabetically
    expect(groups[1]!.skills).toEqual([
      { name: 'Vue.js', current: true },
      { name: 'React', current: false },
    ]);
  });

  it('orders skills frameworks, then libraries, then languages; unlisted ones last, alphabetically', () => {
    const names = ['CSS', 'Tailwind', 'TypeScript', 'Pinia', 'Zod', 'Next.js', 'Vue.js', 'Alpine', 'HTML'];
    const tags = names.map((name, i) => ({ id: 100 + i, name, domainId: 3 }));
    const used = { ...EXPERIENCES[0]!, tags: tags.map(({ id, name }) => ({ id, name })) };
    const groups = buildSkillGroups(DOMAINS, tags, [used], []);
    expect(groups.find((g) => g.title === 'Front-end')!.skills.map((s) => s.name)).toEqual([
      'Vue.js', 'Next.js', 'Pinia', 'Tailwind', 'TypeScript', 'HTML', 'CSS', 'Alpine', 'Zod',
    ]);
  });

  it('puts a tag whose domain is unknown in "Autres"', () => {
    const groups = buildSkillGroups([], TAGS, EXPERIENCES, [PROJECT]);
    expect(groups.map((g) => g.title)).toEqual(['Autres']);
  });
});
