// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { AiSection } from '@/app/components/site/AiSection';
import { ProjectsTab } from '@/app/components/admin/ProjectsTab';
import { ReadOnlyProvider } from '@/app/admin/ReadOnlyContext';
import * as aiService from '@/app/services/admin/project-ai.service';
import * as projectsService from '@/app/services/admin/projects.service';
import * as experiencesService from '@/app/services/admin/experiences.service';
import type { Project, ProjectAi } from '@/app/types/api';

vi.mock('@/app/services/admin/project-ai.service', () => ({ getProjectAi: vi.fn(), saveProjectAi: vi.fn() }));
vi.mock('@/app/services/admin/projects.service', () => ({
  getProjects: vi.fn(), createProject: vi.fn(), updateProject: vi.fn(), deleteProject: vi.fn(), reorderProjects: vi.fn(),
}));
vi.mock('@/app/services/admin/experiences.service', () => ({ getTags: vi.fn(), createTag: vi.fn() }));
const ai = vi.mocked(aiService);

const XSS = '<img src=x onerror="alert(1)">';
const AI: ProjectAi = {
  projectId: 7,
  published: true,
  intro: 'Mon intro',
  method: 'Un paragraphe.\n\nUn autre.',
  guardrails: '- Règle une\n- Règle deux',
  mistake: 'Un cache mal réglé.',
  guidelinesUrl: 'https://example.com/consignes',
  skills: [
    { skill: '/ship', title: 'Livrer', description: 'Commite.', url: 'https://example.com/ship' },
    { skill: '/code-review', title: 'Relire', description: 'Cherche les bugs.', url: null },
  ],
  updatedAt: '2026-12-01T10:00:00.000Z',
};
const PROJECT = {
  id: 7, title: 'Portfolio', description: 'Mon site', projectImageUrl: 'https://example.com/s.png', githubUrl: null, demoUrl: null, position: 0,
  kind: null, scope: null, role: null, context: null, achievements: null, results: null, tags: [], updatedAt: '2026-03-02T10:00:00.000Z',
} satisfies Project;

describe('AiSection (public)', () => {
  it('shows the title and the introduction, the rest folded', () => {
    render(<AiSection ai={AI} projectTitle="Portfolio" />);
    const section = screen.getByRole('region', { name: "Travailler avec l'IA" });
    expect(within(section).getByText('Mon intro')).toBeInTheDocument();
    const details = section.querySelector('details')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')).toHaveTextContent('de la section IA de Portfolio');
    expect(details).not.toContainElement(screen.getByText('Mon intro'));

    details.open = true;
    expect([...details.querySelectorAll('h4')].map((h) => h.textContent)).toEqual(['La méthode', 'Les skills utilisées', 'Les garde-fous', "Un exemple d'erreur"]);
    expect(within(details).getByText('Un autre.')).toBeInTheDocument();
    expect(within(details).getByText('Règle deux').tagName).toBe('LI');
    const rows = within(within(details).getByRole('list', { name: 'Skills utilisées sur Portfolio' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole('link', { name: '/ship' })).toHaveAttribute('href', 'https://example.com/ship');
    expect(within(rows[0]!).getByRole('link', { name: '/ship' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(rows[1]!).queryByRole('link')).toBeNull();
    expect(within(details).getByRole('link', { name: "Lire les consignes données à l'IA" })).toHaveAttribute('href', 'https://example.com/consignes');
  });

  it('leaves out empty fields, the fold when only the introduction is written, and everything when nothing is', () => {
    const empty = { ...AI, intro: null, method: null, guardrails: null, mistake: null, guidelinesUrl: null, skills: [] };
    const { container, rerender } = render(<AiSection ai={{ ...empty, mistake: 'Oups' }} projectTitle="P" />);
    expect([...container.querySelectorAll('h4')].map((h) => h.textContent)).toEqual(["Un exemple d'erreur"]);
    rerender(<AiSection ai={{ ...empty, intro: 'Seule' }} projectTitle="P" />);
    expect(container.querySelector('details')).toBeNull();
    rerender(<AiSection ai={empty} projectTitle="P" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows hostile content as text', () => {
    const { container } = render(
      <AiSection ai={{ ...AI, intro: XSS, method: XSS, guardrails: `- ${XSS}`, mistake: XSS, skills: [{ skill: XSS, title: XSS, description: XSS, url: null }] }} projectTitle={XSS} />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getAllByText(XSS).length).toBeGreaterThan(5);
  });
});

describe('AI dialog of a project (admin)', () => {
  beforeEach(() => {
    vi.mocked(projectsService.getProjects).mockResolvedValue([{ ...PROJECT }]);
    vi.mocked(experiencesService.getTags).mockResolvedValue([]);
    ai.getProjectAi.mockReset().mockResolvedValue({ ...AI });
    ai.saveProjectAi.mockReset().mockResolvedValue({ ...AI });
  });

  const renderTab = (readOnly = false) => render(<ReadOnlyProvider value={readOnly}><ProjectsTab /></ReadOnlyProvider>);
  async function openDialog() {
    const user = userEvent.setup();
    renderTab();
    await user.click(await screen.findByRole('button', { name: 'Section IA de Portfolio' }));
    const dialog = screen.getByRole('dialog', { name: 'Section IA de Portfolio' });
    await within(dialog).findByRole('button', { name: 'Enregistrer' });
    return { user, dialog };
  }
  const skillGroup = (dialog: HTMLElement, n: number) => within(dialog).getByRole('group', { name: `Skill ${n}` });

  it('loads the section and edits every field, with the version it was opened with', async () => {
    const { user, dialog } = await openDialog();
    expect(ai.getProjectAi).toHaveBeenCalledWith(7);
    expect(within(dialog).getByRole('switch', { name: 'Publiée' })).toHaveAttribute('aria-checked', 'true');
    await user.click(within(dialog).getByRole('switch', { name: 'Publiée' }));
    for (const [label, value] of [['Introduction', 'I2'], ['La méthode', 'M2'], ['Les garde-fous', 'G2'], ["Un exemple d'erreur", '  '], ["Lien des consignes données à l'IA", 'https://example.com/2']] as const) {
      const field = within(dialog).getByLabelText(label);
      await user.clear(field);
      await user.type(field, value);
    }
    const first = skillGroup(dialog, 1);
    await user.clear(within(first).getByLabelText('Titre'));
    await user.type(within(first).getByLabelText('Titre'), '  Envoyer ');
    await user.clear(within(first).getByLabelText('Lien (facultatif)'));
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(ai.saveProjectAi).toHaveBeenCalledWith(
      7,
      {
        published: false, intro: 'I2', method: 'M2', guardrails: 'G2', mistake: null, guidelinesUrl: 'https://example.com/2',
        skills: [{ skill: '/ship', title: 'Envoyer', description: 'Commite.', url: null }, AI.skills[1]],
      },
      AI.updatedAt,
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('adds, moves and removes skills', async () => {
    const { user, dialog } = await openDialog();
    expect(within(dialog).getByRole('button', { name: 'Monter /ship' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Descendre /ship' }));
    expect(within(skillGroup(dialog, 1)).getByLabelText('Skill')).toHaveValue('/code-review');
    await user.click(within(dialog).getByRole('button', { name: 'Retirer /ship' }));
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter une skill' }));
    const added = skillGroup(dialog, 2);
    await user.type(within(added).getByLabelText('Skill'), '/db-change');
    await user.type(within(added).getByLabelText('Titre'), 'Base');
    await user.type(within(added).getByLabelText('Description'), 'Migre.');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(ai.saveProjectAi.mock.calls[0]![1].skills).toEqual([AI.skills[1], { skill: '/db-change', title: 'Base', description: 'Migre.', url: null }]);
  });

  it('starts as an unpublished draft when the project has no section', async () => {
    ai.getProjectAi.mockResolvedValue(null);
    const { user, dialog } = await openDialog();
    expect(within(dialog).getByRole('switch', { name: 'Publiée' })).toHaveAttribute('aria-checked', 'false');
    expect(within(dialog).getByText('Aucune skill.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Introduction'), 'Bonjour');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(ai.saveProjectAi).toHaveBeenCalledWith(7, expect.objectContaining({ published: false, intro: 'Bonjour', skills: [] }), null);
  });

  it('never sends a skill with a blank required field', async () => {
    const { user, dialog } = await openDialog();
    const description = within(skillGroup(dialog, 2)).getByLabelText('Description');
    await user.clear(description);
    await user.type(description, '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Skill 2, champ requis : Description');
    expect(ai.saveProjectAi).not.toHaveBeenCalled();
  });

  it('shows a conflict and keeps the form open; reopening loads the latest version', async () => {
    ai.saveProjectAi.mockRejectedValue(new AxiosError('Conflict', '409', undefined, undefined, { status: 409, data: { message: 'La section IA a été modifiée entre-temps' } } as AxiosResponse));
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('La section IA a été modifiée entre-temps');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    ai.getProjectAi.mockResolvedValue({ ...AI, intro: 'Plus récente' });
    await user.click(screen.getByRole('button', { name: 'Section IA de Portfolio' }));
    expect(await screen.findByLabelText('Introduction')).toHaveValue('Plus récente');
  });

  it('shows a loading error instead of an empty form that could overwrite the section', async () => {
    ai.getProjectAi.mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    renderTab();
    await user.click(await screen.findByRole('button', { name: 'Section IA de Portfolio' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger la section IA');
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();
  });

  it('is not offered in read-only mode', async () => {
    renderTab(true);
    expect(await screen.findByText('Portfolio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Section IA/ })).not.toBeInTheDocument();
  });
});
