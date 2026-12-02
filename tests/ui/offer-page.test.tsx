// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import OfferPage, { metadata } from '@/app/offre/page';
import { getCurrentUser } from '@/server/auth';
import { getPublicHero } from '@/server/services/hero';
import { OFFER } from '@/app/config/offer';

vi.mock('@/server/auth', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/server/services/hero', () => ({ getPublicHero: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
// Draft by default, as in production today; switched to public per test
const flags = vi.hoisted(() => ({ offerPublic: false }));
vi.mock('@/app/config/offer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/app/config/offer')>()),
  get OFFER_PUBLIC() {
    return flags.offerPublic;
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
const ADMIN = { id: 1, email: 'admin@example.com', name: 'Admin' };

beforeEach(() => {
  flags.offerPublic = false;
  vi.mocked(getPublicHero).mockResolvedValue(HERO);
  vi.mocked(getCurrentUser).mockResolvedValue(null);
});

describe('Offer page (draft)', () => {
  it('answers 404 to visitors without reading anything else', async () => {
    await expect(OfferPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(getPublicHero).not.toHaveBeenCalled();
  });

  it('shows the whole offer to the admin, with the draft banner', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(ADMIN as Awaited<ReturnType<typeof getCurrentUser>>);
    render(await OfferPage());

    expect(screen.getByText(/Brouillon : cette page n'est visible que par vous/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: OFFER.title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Ce que je mets en place' })).toBeInTheDocument();
    expect(screen.getByText('1 500 €')).toBeInTheDocument();
    expect(screen.getByText("30 % d'acompte à la commande, le solde à la livraison")).toBeInTheDocument();

    // Five steps of the client journey, in order
    const journey = screen.getByRole('heading', { level: 2, name: /Le parcours d'un nouveau client/ }).parentElement!;
    const steps = within(journey.querySelector('ol')!).getAllByRole('heading', { level: 3 });
    expect(steps.map((step) => step.textContent)).toEqual(['La demande arrive', 'La confirmation part', 'Le rappel', 'La convention', 'Les relances']);

    // Both calls to action lead to the contact form
    const ctas = screen.getAllByRole('link', { name: new RegExp(OFFER.cta) });
    expect(ctas).toHaveLength(2);
    for (const cta of ctas) expect(cta).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'Voir le prix' })).toHaveAttribute('href', '#prix');
  });

  it('is kept out of search results while it is a draft', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('shows no email or phone number', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(ADMIN as Awaited<ReturnType<typeof getCurrentUser>>);
    const { container } = render(await OfferPage());
    expect(container.textContent).not.toMatch(/@|\+33|0[1-9](?:[ .]?\d{2}){4}/);
  });
});

describe('Offer page (public)', () => {
  it('opens to visitors without the draft banner once OFFER_PUBLIC is on', async () => {
    flags.offerPublic = true;
    render(await OfferPage());

    expect(getCurrentUser).not.toHaveBeenCalled();
    expect(screen.queryByText(/Brouillon/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: OFFER.title })).toBeInTheDocument();
  });
});
