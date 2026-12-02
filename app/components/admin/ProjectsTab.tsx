"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "../common/Button";
import { ErrorBanner } from "../common/ErrorBanner";
import { TextLink } from "../common/AppLink";
import { ImageWithFallback } from "../common/ImageWithFallback";
import { TagList } from "../common/Tag";
import { AdminPanel, DeleteButton, EditButton, DeleteConfirmDialog, ReorderButtons, ViewLink, movedIds, nextPosition } from "./common/AdminUi";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../common/table";
import {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  reorderProjects,
  type ProjectPayload,
} from "@/app/services/admin/projects.service";
import { createTag, getTags } from "@/app/services/admin/experiences.service";
import { getErrorMessage, isConflict } from "@/app/config/api.config";
import { CASE_STUDIES_ENABLED } from "@/app/config/content";
import { ProjectDialog, type ProjectDialogTab, type ProjectFormData } from "./projects-tab/modal/ProjectDialog";
import { useProjectAi } from "./projects-tab/useProjectAi";
import type { Project, Tag } from "@/app/types/api";
import { useReadOnly } from "@/app/admin/ReadOnlyContext";
import type { JSX } from "react";
import type { TagWithDomain } from "@/app/types/api";

const EMPTY_FORM: ProjectFormData = {
  title: "",
  description: "",
  projectImageUrl: "",
  githubUrl: "",
  demoUrl: "",
  tags: [],
  position: 0,
  kind: "",
  scope: "",
  role: "",
  context: "",
  achievements: "",
  results: "",
};

// Empty optional fields are stored as null (the case study then shows its placeholders)
const orNull = (value: string): string | null => value.trim() || null;

const toPayload = (form: ProjectFormData): ProjectPayload => ({
  ...form,
  githubUrl: orNull(form.githubUrl),
  demoUrl: orNull(form.demoUrl),
  kind: orNull(form.kind),
  scope: orNull(form.scope),
  role: orNull(form.role),
  context: orNull(form.context),
  achievements: orNull(form.achievements),
  results: orNull(form.results),
  tags: form.tags.map((tag: Tag) => tag.id),
});

const toForm = (project: Project): ProjectFormData => ({
  title: project.title,
  description: project.description,
  projectImageUrl: project.projectImageUrl,
  githubUrl: project.githubUrl ?? "",
  demoUrl: project.demoUrl ?? "",
  tags: project.tags,
  position: project.position,
  kind: project.kind ?? "",
  scope: project.scope ?? "",
  role: project.role ?? "",
  context: project.context ?? "",
  achievements: project.achievements ?? "",
  results: project.results ?? "",
});

/** Same content? Keys are in the same order (both come from `toPayload`); the order of tags does not matter. */
const samePayload = (a: ProjectPayload, b: ProjectPayload): boolean => {
  const key = (payload: ProjectPayload): string => JSON.stringify({ ...payload, tags: [...payload.tags].sort((x: number, y: number) => x - y) });
  return key(a) === key(b);
};

const VISIBLE_TAGS = 4;

export function ProjectsTab(): JSX.Element {
  const readOnly = useReadOnly();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [dialogTab, setDialogTab] = useState<ProjectDialogTab>("project");
  const ai = useProjectAi();
  const [formData, setFormData] = useState<ProjectFormData>(EMPTY_FORM);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const fetchProjects = useCallback(async () => setProjects(await getProjects()), []);

  // Initial load: state is only set once the requests resolve
  useEffect(() => {
    Promise.all([getProjects(), getTags()])
      .then(([loadedProjects, loadedTags]: [Project[], TagWithDomain[]]) => {
        setProjects(loadedProjects);
        setTags(loadedTags);
      })
      .catch((err: unknown) => setError(getErrorMessage(err, "Impossible de charger les projets")));
  }, []);

  const resetForm = (): void => {
    setFormData(EMPTY_FORM);
    setEditingProject(null);
    setFormError("");
    setDialogTab("project");
    ai.startEmpty();
    setIsDialogOpen(false);
  };

  const handleEdit = (project: Project): void => {
    setDeleteTargetId(null);
    setEditingProject(project);
    setFormData(toForm(project));
    ai.load(project.id);
    setDialogTab("project");
    setFormError("");
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: number): Promise<void> => {
    setIsBusy(true);
    try {
      await deleteProject(id);
      await fetchProjects();
    } catch (err) {
      setError(getErrorMessage(err, "Impossible de supprimer le projet"));
    } finally {
      // Closed once the server has answered, also on error so the message is visible
      setDeleteTargetId(null);
      setIsBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1): Promise<void> => {
    setIsBusy(true);
    try {
      setProjects(await reorderProjects(movedIds(projects, index, direction)));
    } catch (err) {
      setError(getErrorMessage(err, "Impossible de changer l'ordre"));
    } finally {
      setIsBusy(false);
    }
  };

  // Required fields must contain more than whitespace (`required` alone accepts "   ")
  const isFormValid = Boolean(formData.title.trim() && formData.description.trim() && formData.projectImageUrl.trim());

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!isFormValid) return;
    const invalidAi = ai.invalid();
    if (invalidAi) {
      setDialogTab("ai");
      setFormError(invalidAi);
      return;
    }
    setIsSaving(true);
    setFormError("");
    // What is being saved, so an error shows in the tab it comes from
    let step: ProjectDialogTab = "project";
    let projectSaved = false;
    try {
      const payload = toPayload(formData);
      let project = editingProject;
      // Saved apart from the AI section: an untouched part is not sent, so its date does not move
      if (!project) {
        // Computed on submit (the list may still be loading when the form opens)
        project = await createProject({ ...payload, position: nextPosition(projects) });
        projectSaved = true;
      } else if (!samePayload(payload, toPayload(toForm(project)))) {
        project = await updateProject(project.id, payload, project.updatedAt);
        projectSaved = true;
      }
      // From now on the project exists: if the AI section fails, trying again must not create it twice
      setEditingProject(project);
      step = "ai";
      if (ai.isDirty) await ai.save(project.id);
      resetForm();
      await fetchProjects().catch((err: unknown) => setError(getErrorMessage(err, "Enregistré, mais la liste n'a pas pu être rechargée")));
    } catch (err) {
      setDialogTab(step);
      const message = getErrorMessage(err, step === "ai" ? "Impossible d'enregistrer la section IA" : "Impossible d'enregistrer le projet");
      setFormError(projectSaved ? `Le projet est enregistré, mais pas sa section IA. ${message}` : message);
      // Changed elsewhere, or only the project saved: the list shows the latest version
      if (step === "ai" || isConflict(err)) await fetchProjects().catch(() => undefined);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateTag = async (name: string): Promise<TagWithDomain> => {
    const tag = await createTag(name);
    setTags((current: Tag[]) => [...current, tag].sort((a: Tag, b: Tag) => a.name.localeCompare(b.name)));
    return tag;
  };

  const count = projects.length;

  return (
    <AdminPanel
      title="Projets"
      summary={`${count} projet${count > 1 ? "s" : ""} au total`}
      action={
        !readOnly && (
          <Button
            onClick={() => {
              resetForm();
              setIsDialogOpen(true);
            }}
          >
            <Plus size={20} aria-hidden="true" />
            Nouveau projet
          </Button>
        )
      }
    >
      <ErrorBanner message={error} onClose={() => setError("")} className="m-4" />
      {!readOnly && (
        <ProjectDialog
          isOpen={isDialogOpen}
          onOpenChange={(open: boolean) => {
            // Not while saving: the answer would come back to a closed form
            if (open) setIsDialogOpen(true);
            else if (!isSaving) resetForm();
          }}
          isEditing={Boolean(editingProject)}
          isSaving={isSaving}
          isProjectValid={isFormValid}
          tab={dialogTab}
          onTabChange={setDialogTab}
          ai={ai}
          error={formError}
          formData={formData}
          tags={tags}
          onFormChange={setFormData}
          onCreateTag={handleCreateTag}
          onSubmit={handleSubmit}
          onReset={resetForm}
        />
      )}
      {count === 0 ? (
        <p className="p-6 font-display text-base text-slate">Aucun projet. Ajoutez le premier avec le bouton « Nouveau projet ».</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Ordre</TableHead>
              <TableHead>Projet</TableHead>
              <TableHead>GitHub</TableHead>
              <TableHead>Image</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project: Project, index: number) => (
              <TableRow key={project.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="w-5 font-mono text-sm text-slate">{index + 1}</span>
                    {!readOnly && (
                      <ReorderButtons
                        name={project.title}
                        onUp={() => handleMove(index, -1)}
                        onDown={() => handleMove(index, 1)}
                        isFirst={index === 0}
                        isLast={index === count - 1}
                        disabled={isBusy}
                      />
                    )}
                  </div>
                </TableCell>
                <TableCell className="min-w-56">
                  <div className="flex flex-col gap-1">
                    <span className="font-bold">{project.title}</span>
                    <span className="line-clamp-2 max-w-md text-sm text-slate">{project.description}</span>
                  </div>
                </TableCell>
                <TableCell className="max-w-48 truncate font-mono text-[13px]">
                  {project.githubUrl ? (
                    <TextLink href={project.githubUrl} newTab>
                      {project.githubUrl.replace(/^https?:\/\/(www\.)?/, "")}
                    </TextLink>
                  ) : (
                    <span className="text-slate">Aucun</span>
                  )}
                </TableCell>
                <TableCell>
                  <ImageWithFallback src={project.projectImageUrl} alt={`Capture de ${project.title}`} width={160} height={96} sizes="80px" className="h-12 w-20 rounded border border-line bg-mist object-cover" />
                </TableCell>
                <TableCell>
                  <TagList names={project.tags.map((tag: Tag) => tag.name)} label={`Tags de ${project.title}`} variant="compact" limit={VISIBLE_TAGS} className="gap-1.5" />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {/* The case study page redirects to the home page while CASE_STUDIES_ENABLED is false */}
                    {CASE_STUDIES_ENABLED && <ViewLink label={`Voir ${project.title} sur le site`} href={`/projets/${project.id}`} />}
                    {!readOnly && (
                      <>
                        <EditButton label={`Modifier ${project.title}`} onClick={() => handleEdit(project)} />
                        <DeleteButton label={`Supprimer ${project.title}`} onClick={() => setDeleteTargetId(project.id)} />
                      </>
                    )}
                  </div>
                  {deleteTargetId === project.id && (
                    <DeleteConfirmDialog
                      question={`Supprimer « ${project.title} » ?`}
                      detail="Le projet, son étude de cas et sa section IA seront retirés du site. Cette action est définitive."
                      onConfirm={() => handleDelete(project.id)}
                      onCancel={() => setDeleteTargetId(null)}
                      busy={isBusy}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </AdminPanel>
  );
}
