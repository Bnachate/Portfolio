// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CompanyLogo, companyInitials } from '@/app/components/common/CompanyLogo';
import { GitHubIcon, LinkedInIcon } from '@/app/components/common/BrandIcons';
import { SiteFooter } from '@/app/components/site/SiteFooter';
import { CompaniesTab } from '@/app/components/admin/CompaniesTab';
import { ReadOnlyProvider } from '@/app/admin/ReadOnlyContext';
import * as companiesService from '@/app/services/admin/companies.service';
import type { Company } from '@/app/types/api';

vi.mock('@/app/services/admin/companies.service', () => ({
  getCompanies: vi.fn(),
  updateCompany: vi.fn(),
  deleteCompany: vi.fn(),
}));
const service = vi.mocked(companiesService);

const logo = () => screen.getByTestId('company-logo');

describe('CompanyLogo', () => {
  it('shows the logo, hidden from screen readers (the company name is written next to it)', () => {
    render(<CompanyLogo name="Weborama" logoUrl="/logos/weborama.png" />);
    expect(logo()).toHaveAttribute('aria-hidden', 'true');
    expect(logo().querySelector('img')).toHaveAttribute('src', '/logos/weborama.png');
    expect(logo().querySelector('img')).toHaveAttribute('alt', '');
  });

  it('shows the initials without a logo, and when the image fails to load', () => {
    const { rerender } = render(<CompanyLogo name="Octelio Conseil" logoUrl={null} />);
    expect(logo()).toHaveTextContent('OC');
    rerender(<CompanyLogo name="Octelio Conseil" logoUrl="https://example.com/broken.png" />);
    fireEvent.error(logo().querySelector('img')!);
    expect(logo().querySelector('img')).toBeNull();
    expect(logo()).toHaveTextContent('OC');
    // A new URL (fixed in the admin) is tried again
    rerender(<CompanyLogo name="Octelio Conseil" logoUrl="/logos/octelio.png" />);
    expect(logo().querySelector('img')).toHaveAttribute('src', '/logos/octelio.png');
  });

  it('takes at most two initials', () => {
    expect(companyInitials('Weborama')).toBe('W');
    expect(companyInitials('Octelio Conseil')).toBe('OC');
    expect(companyInitials('Nouvelle Boîte & Cie')).toBe('NB');
    expect(companyInitials('')).toBe('');
  });
});

describe('Icons of external sites', () => {
  it('are decorative: GitHub and LinkedIn links keep their text as accessible name', () => {
    render(<SiteFooter links={{ githubUrl: 'https://github.com/x', linkedinUrl: 'https://www.linkedin.com/in/x/' }} />);
    const github = screen.getByRole('link', { name: 'GitHub' });
    const linkedin = screen.getByRole('link', { name: 'LinkedIn' });
    expect(github.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(linkedin.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('take the size they are given', () => {
    const { container } = render(
      <>
        <GitHubIcon size={24} />
        <LinkedInIcon />
      </>,
    );
    const [github, linkedin] = container.querySelectorAll('svg');
    expect(github).toHaveAttribute('width', '24');
    expect(linkedin).toHaveAttribute('width', '18');
  });
});

describe('CompaniesTab logo field', () => {
  const OCTELIO: Company = {
    id: 3, name: 'Octelio Conseil', slug: 'octelio-conseil', sector: null, websiteUrl: null, logoUrl: null,
    context: null, experienceCount: 1, updatedAt: '2026-03-03T10:00:00.000Z',
  };

  it('previews the logo as it is typed, then sends it trimmed (empty = null)', async () => {
    service.getCompanies.mockResolvedValue([{ ...OCTELIO }]);
    service.updateCompany.mockImplementation(async (id, payload) => ({ ...OCTELIO, ...payload, id }) as never);
    render(
      <ReadOnlyProvider value={false}>
        <CompaniesTab />
      </ReadOnlyProvider>,
    );
    const row = (await screen.findByText('Octelio Conseil')).closest('tr')!;
    expect(within(row).getByTestId('company-logo')).toHaveTextContent('OC');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Modifier Octelio Conseil' }));
    const dialog = screen.getByRole('dialog', { name: 'Modifier Octelio Conseil' });
    await user.type(within(dialog).getByLabelText('Logo'), '  /logos/octelio.png ');
    expect(within(dialog).getByTestId('company-logo').querySelector('img')).toHaveAttribute('src', '/logos/octelio.png');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(service.updateCompany).toHaveBeenCalledWith(3, expect.objectContaining({ logoUrl: '/logos/octelio.png' }), OCTELIO.updatedAt);
    expect(within(screen.getByText('Octelio Conseil').closest('tr')!).getByTestId('company-logo').querySelector('img')).toHaveAttribute('src', '/logos/octelio.png');
  });
});
