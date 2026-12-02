// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routerMock } from './setup-ui';
import { AdminDashboard } from '@/app/admin/AdminDashboard';
import * as experiencesService from '@/app/services/admin/experiences.service';
import * as contactsService from '@/app/services/admin/contacts.service';
import { logout } from '@/app/services/auth.service';
import type { ContactMessage } from '@/app/types/api';
import apiClient from '@/app/config/api.config';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

// Runs the API client's error interceptor as if a request answered 401
type Rejected = (error: AxiosError) => Promise<never>;
const expireSession = () =>
  (apiClient.interceptors.response as unknown as { handlers: { rejected: Rejected }[] }).handlers[0]!.rejected(
    new AxiosError('Request failed', '401', { url: '/tags' } as InternalAxiosRequestConfig, undefined, { status: 401, data: {} } as AxiosResponse),
  );

vi.mock('@/app/services/admin/experiences.service', () => ({
  getExperiences: vi.fn(),
  createExperience: vi.fn(),
  updateExperience: vi.fn(),
  deleteExperience: vi.fn(),
  reorderExperiences: vi.fn(),
  getTags: vi.fn(),
  createTag: vi.fn(),
}));
vi.mock('@/app/services/admin/contacts.service', () => ({
  getContacts: vi.fn(),
  updateContactStatus: vi.fn(),
  deleteContact: vi.fn(),
  sendContactMessage: vi.fn(),
}));
vi.mock('@/app/services/auth.service', () => ({ login: vi.fn(), logout: vi.fn() }));
vi.mock('@/app/services/admin/companies.service', () => ({ getCompanies: vi.fn(async () => []), updateCompany: vi.fn(), deleteCompany: vi.fn() }));

const message = (id: number, status: ContactMessage['status']): ContactMessage => ({
  id,
  name: `Visiteur ${id}`,
  email: `v${id}@example.com`,
  subject: 'Sujet',
  message: 'Bonjour',
  status,
  createdAt: '2026-11-20T10:00:00.000Z',
});

beforeEach(() => {
  vi.mocked(experiencesService.getExperiences).mockResolvedValue([]);
  vi.mocked(experiencesService.getTags).mockResolvedValue([]);
  vi.mocked(contactsService.getContacts).mockResolvedValue([]);
});

describe('AdminDashboard (read-only visitor)', () => {
  it('shows the read-only banner, a login link and no Messages tab', async () => {
    render(<AdminDashboard readOnly />);
    expect(screen.getByText(/Mode lecture seule/)).toBeInTheDocument();
    expect(screen.getByText('Consultation en lecture seule')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Connexion' })).toHaveAttribute('href', '/auth/login');
    expect(screen.getByRole('link', { name: 'Voir le site' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: /déconnexion/i })).not.toBeInTheDocument();
    // The draft offer page is the admin's secret
    expect(screen.queryByRole('link', { name: /Offre/ })).not.toBeInTheDocument();

    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual(['Expériences', 'Entreprises', 'Projets', 'Tags', 'Domaines', 'Hero']);
    // Contact messages are never even requested
    await screen.findByRole('heading', { level: 2, name: 'Expériences' });
    expect(contactsService.getContacts).not.toHaveBeenCalled();
  });
});

describe('AdminDashboard (admin)', () => {
  it('shows every tab including Messages, and no read-only banner', async () => {
    const user = userEvent.setup();
    render(<AdminDashboard readOnly={false} />);

    expect(screen.queryByText(/Mode lecture seule/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Offre (brouillon)' })).toHaveAttribute('href', '/offre');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Expériences', 'Entreprises', 'Messages', 'Projets', 'Tags', 'Domaines', 'Hero']);

    await user.click(screen.getByRole('tab', { name: 'Messages' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Messages' })).toBeInTheDocument();
    expect(contactsService.getContacts).toHaveBeenCalled();
  });

  it('shows the number of unread messages on the Messages tab, and updates it when one is read', async () => {
    vi.mocked(contactsService.getContacts).mockResolvedValue([message(1, 'new'), message(2, 'new'), message(3, 'done')]);
    vi.mocked(contactsService.updateContactStatus).mockImplementation(async (id, status) => message(id, status));
    const user = userEvent.setup();
    render(<AdminDashboard readOnly={false} />);

    const tab = await screen.findByRole('tab', { name: 'Messages 2 non lus' });
    await user.click(tab);
    await user.click(await screen.findByRole('button', { name: /Visiteur 1/ }));
    expect(await screen.findByRole('tab', { name: 'Messages 1 non lu' })).toBeInTheDocument();
  });

  it('logs out and returns to the site', async () => {
    vi.mocked(logout).mockResolvedValue({} as never);
    const user = userEvent.setup();
    render(<AdminDashboard readOnly={false} />);

    await user.click(screen.getByRole('button', { name: /déconnexion/i }));
    expect(logout).toHaveBeenCalled();
    expect(routerMock.push).toHaveBeenCalledWith('/');
  });

  it('goes back to the login page when an API call says the session expired, and stops listening once closed', async () => {
    routerMock.replace.mockClear();
    const { unmount } = render(<AdminDashboard readOnly={false} />);

    await expect(expireSession()).rejects.toBeInstanceOf(AxiosError);
    expect(routerMock.replace).toHaveBeenCalledWith('/auth/login');

    unmount();
    routerMock.replace.mockClear();
    await expect(expireSession()).rejects.toBeInstanceOf(AxiosError);
    expect(routerMock.replace).not.toHaveBeenCalled();
  });
});

describe('AdminDashboard (session expiry, read-only)', () => {
  it('never redirects a visitor', async () => {
    routerMock.replace.mockClear();
    render(<AdminDashboard readOnly />);
    await expect(expireSession()).rejects.toBeInstanceOf(AxiosError);
    expect(routerMock.replace).not.toHaveBeenCalled();
  });
});
