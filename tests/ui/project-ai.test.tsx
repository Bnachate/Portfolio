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

describe('IA tab of the project dialog (admin)', () => {
  const proj = vi.mocked(projectsService);
  const conflict = (message: string) => new AxiosError('Conflict', '409', undefined, undefined, { status: 409, data: { message } } as AxiosResponse);

  beforeEach(() => {
    proj.getProjects.mockReset().mockResolvedValue([{ ...PROJECT }]);
    proj.createProject.mockReset();
    proj.updateProject.mockReset();
    vi.mocked(experiencesService.getTags).mockResolvedValue([]);
    ai.getProjectAi.mockReset().mockResolvedValue({ ...AI });
    ai.saveProjectAi.mockReset().mockImplementation(async (projectId, payload) => ({ ...payload, projectId, updatedAt: '2026-12-02T10:00:00.000Z' }));
  });

  const renderTab = (readOnly = false) => render(<ReadOnlyProvider value={readOnly}><ProjectsTab /></ReadOnlyProvider>);
  async function openDialog(button = 'Modifier Portfolio') {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText('Portfolio');
    await user.click(screen.getByRole('button', { name: button }));
    const dialog = screen.getByRole('dialog');
    const tab = (name: string) => within(dialog).getByRole('tab', { name });
    return { user, dialog, tab, save: () => user.click(within(dialog).getByRole('button', { name: /^(Mettre à jour|Créer)$/ })) };
  }
  async function openAiTab(button?: string) {
    const opened = await openDialog(button);
    await opened.user.click(opened.tab('IA'));
    await within(opened.dialog).findByRole('switch', { name: 'Publiée' });
    return opened;
  }
  const skillGroup = (dialog: HTMLElement, n: number) => within(dialog).getByRole('group', { name: `Skill ${n}` });

  it('opens on the project, with the AI section one tab away and no other button in the table', async () => {
    const { user, dialog, tab } = await openDialog();
    expect(tab('Projet')).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByLabelText('Titre du projet')).toHaveValue('Portfolio');
    await user.click(tab('IA'));
    expect(await within(dialog).findByLabelText('Introduction')).toHaveValue('Mon intro');
    expect(within(dialog).queryByLabelText('Titre du projet')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Section IA/, hidden: true })).not.toBeInTheDocument();
  });

  it('edits every field of the section and saves it alone, with the version it was opened with', async () => {
    const { user, dialog, save } = await openAiTab();
    expect(ai.getProjectAi).toHaveBeenCalledWith(7);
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
    await save();

    expect(ai.saveProjectAi).toHaveBeenCalledWith(
      7,
      {
        published: false, intro: 'I2', method: 'M2', guardrails: 'G2', mistake: null, guidelinesUrl: 'https://example.com/2',
        skills: [{ skill: '/ship', title: 'Envoyer', description: 'Commite.', url: null }, AI.skills[1]],
      },
      AI.updatedAt,
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // The project itself did not change: its version and its date are left alone
    expect(proj.updateProject).not.toHaveBeenCalled();
  });

  it('saves the project alone when the section did not change, and nothing when nothing did', async () => {
    proj.updateProject.mockResolvedValue({ ...PROJECT, title: 'Renommé' });
    const { user, dialog, tab, save } = await openAiTab();
    await user.click(tab('Projet'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), ' 2');
    await save();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(proj.updateProject).toHaveBeenCalledWith(7, expect.objectContaining({ title: 'Portfolio 2' }), PROJECT.updatedAt);
    expect(ai.saveProjectAi).not.toHaveBeenCalled();

    proj.updateProject.mockClear();
    await user.click(await screen.findByRole('button', { name: 'Modifier Portfolio' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mettre à jour' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(proj.updateProject).not.toHaveBeenCalled();
    expect(ai.saveProjectAi).not.toHaveBeenCalled();
  });

  it('saves both with one button, and keeps what is typed when switching tabs', async () => {
    proj.updateProject.mockResolvedValue({ ...PROJECT, title: 'Portfolio 2' });
    const { user, dialog, tab, save } = await openAiTab();
    await user.type(within(dialog).getByLabelText('Introduction'), ' bis');
    await user.click(tab('Projet'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), ' 2');
    await user.click(tab('IA'));
    expect(within(dialog).getByLabelText('Introduction')).toHaveValue('Mon intro bis');
    await save();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(proj.updateProject).toHaveBeenCalledWith(7, expect.objectContaining({ title: 'Portfolio 2' }), PROJECT.updatedAt);
    expect(ai.saveProjectAi).toHaveBeenCalledWith(7, expect.objectContaining({ intro: 'Mon intro bis' }), AI.updatedAt);
  });

  it('creates a project with its section, a draft by default', async () => {
    proj.createProject.mockResolvedValue({ ...PROJECT, id: 12, title: 'Neuf' });
    const { user, dialog, tab, save } = await openAiTab('Nouveau projet');
    expect(ai.getProjectAi).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('switch', { name: 'Publiée' })).toHaveAttribute('aria-checked', 'false');
    expect(within(dialog).getByText('Aucune skill.')).toBeInTheDocument();
    // The required fields are in the other tab
    expect(within(dialog).getByRole('button', { name: 'Créer' })).toBeDisabled();
    expect(within(dialog).getByText(/remplissez le titre, la description et l'image/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Introduction'), 'Bonjour');
    await user.click(tab('Projet'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), 'Neuf');
    await user.type(within(dialog).getByLabelText('Description'), 'D');
    await user.type(within(dialog).getByLabelText("URL de l'image"), 'https://example.com/n.png');
    await save();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(proj.createProject).toHaveBeenCalledWith(expect.objectContaining({ title: 'Neuf' }));
    expect(ai.saveProjectAi).toHaveBeenCalledWith(12, expect.objectContaining({ published: false, intro: 'Bonjour', skills: [] }), null);
  });

  it('a section refused after the project was created is retried without creating the project twice', async () => {
    proj.createProject.mockResolvedValue({ ...PROJECT, id: 12, title: 'Neuf', description: 'D', projectImageUrl: 'https://example.com/n.png', position: 0 });
    proj.updateProject.mockResolvedValue({ ...PROJECT, id: 12 });
    ai.saveProjectAi.mockRejectedValueOnce(new AxiosError('Bad', '400', undefined, undefined, { status: 400, data: { message: 'guidelinesUrl: URL http(s) invalide' } } as AxiosResponse));
    const { user, dialog, tab, save } = await openAiTab('Nouveau projet');
    await user.type(within(dialog).getByLabelText('Introduction'), 'Bonjour');
    await user.click(tab('Projet'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), 'Neuf');
    await user.type(within(dialog).getByLabelText('Description'), 'D');
    await user.type(within(dialog).getByLabelText("URL de l'image"), 'https://example.com/n.png');
    await save();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Le projet est enregistré, mais pas sa section IA. guidelinesUrl: URL http(s) invalide');
    expect(tab('IA')).toHaveAttribute('aria-selected', 'true');
    await save();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(proj.createProject).toHaveBeenCalledTimes(1);
    expect(ai.saveProjectAi).toHaveBeenCalledTimes(2);
    expect(ai.saveProjectAi.mock.calls[1]![0]).toBe(12);
  });

  it('adds, moves and removes skills', async () => {
    const { user, dialog, save } = await openAiTab();
    expect(within(dialog).getByRole('button', { name: 'Monter /ship' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Descendre /ship' }));
    expect(within(skillGroup(dialog, 1)).getByLabelText('Skill')).toHaveValue('/code-review');
    await user.click(within(dialog).getByRole('button', { name: 'Retirer /ship' }));
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter une skill' }));
    const added = skillGroup(dialog, 2);
    await user.type(within(added).getByLabelText('Skill'), '/db-change');
    await user.type(within(added).getByLabelText('Titre'), 'Base');
    await user.type(within(added).getByLabelText('Description'), 'Migre.');
    await save();
    expect(ai.saveProjectAi.mock.calls[0]![1].skills).toEqual([AI.skills[1], { skill: '/db-change', title: 'Base', description: 'Migre.', url: null }]);
  });

  it('never saves anything with a blank skill field, and shows it even from the other tab', async () => {
    const { user, dialog, tab, save } = await openAiTab();
    const description = within(skillGroup(dialog, 2)).getByLabelText('Description');
    await user.clear(description);
    await user.type(description, '   ');
    await user.click(tab('Projet'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), ' 2');
    await save();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Skill 2, champ requis : Description');
    expect(tab('IA')).toHaveAttribute('aria-selected', 'true');
    expect(proj.updateProject).not.toHaveBeenCalled();
    expect(ai.saveProjectAi).not.toHaveBeenCalled();
  });

  it('an error of the project shows in its tab, before the section is sent', async () => {
    proj.updateProject.mockRejectedValue(conflict('Ce projet a été modifié entre-temps'));
    const { user, dialog, tab, save } = await openDialog();
    await user.type(within(dialog).getByLabelText('Titre du projet'), ' 2');
    await user.click(tab('IA'));
    await user.type(await within(dialog).findByLabelText('Introduction'), ' bis');
    await save();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/^Ce projet a été modifié entre-temps/);
    expect(tab('Projet')).toHaveAttribute('aria-selected', 'true');
    expect(ai.saveProjectAi).not.toHaveBeenCalled();
  });

  it('shows a conflict on the section and keeps the form open; reopening loads the latest version', async () => {
    ai.saveProjectAi.mockRejectedValue(conflict('La section IA a été modifiée entre-temps'));
    const { user, dialog, save } = await openAiTab();
    await user.type(within(dialog).getByLabelText('Introduction'), ' bis');
    await save();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/^La section IA a été modifiée entre-temps/);
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    ai.getProjectAi.mockResolvedValue({ ...AI, intro: 'Plus récente' });
    await user.click(screen.getByRole('button', { name: 'Modifier Portfolio' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('tab', { name: 'IA' }));
    expect(await screen.findByLabelText('Introduction')).toHaveValue('Plus récente');
  });

  it('a section that cannot be loaded shows the error, and never overwrites it when the project is saved', async () => {
    ai.getProjectAi.mockRejectedValue(new Error('network'));
    proj.updateProject.mockResolvedValue({ ...PROJECT });
    const { user, dialog, tab, save } = await openDialog();
    await user.click(tab('IA'));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Impossible de charger la section IA');
    expect(within(dialog).queryByLabelText('Introduction')).not.toBeInTheDocument();
    await user.click(tab('Projet'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), ' 2');
    await save();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(proj.updateProject).toHaveBeenCalled();
    expect(ai.saveProjectAi).not.toHaveBeenCalled();
  });

  it('a late answer for a project closed meanwhile never fills the form of another one', async () => {
    const late: ((value: ProjectAi) => void)[] = [];
    ai.getProjectAi.mockImplementationOnce(() => new Promise((resolve) => { late.push(resolve); }));
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    await user.click(screen.getByRole('button', { name: 'Nouveau projet' }));
    late[0]!({ ...AI, intro: 'Autre projet' });
    await user.click(within(screen.getByRole('dialog')).getByRole('tab', { name: 'IA' }));
    expect(screen.getByLabelText('Introduction')).toHaveValue('');
  });

  it('says when the list cannot be reloaded, the save itself being done', async () => {
    proj.updateProject.mockResolvedValue({ ...PROJECT });
    const { user, dialog, save } = await openDialog();
    proj.getProjects.mockRejectedValueOnce(new Error('network'));
    await user.type(within(dialog).getByLabelText('Titre du projet'), ' 2');
    await save();
    expect(await screen.findByText("Enregistré, mais la liste n'a pas pu être rechargée")).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is not offered in read-only mode', async () => {
    renderTab(true);
    expect(await screen.findByText('Portfolio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Modifier|Section IA/ })).not.toBeInTheDocument();
  });
});
