"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorBanner } from "../common/ErrorBanner";
import { TagList } from "../common/Tag";
import { StatusBadge } from "../common/StatusBadge";
import { AdminPanel, DeleteButton, EditButton, DeleteConfirmDialog, ReorderButtons, movedIds, nextPosition } from "./common/AdminUi";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../common/table";
import { ExperienceDialog, type ExperienceFormData } from "./experiences-tab/modal/ExperienceDialog";
import {
  getExperiences,
  createExperience,
  updateExperience,
  deleteExperience,
  reorderExperiences,
  type ExperiencePayload,
} from "@/app/services/admin/experiences.service";
import { createTag, getTags } from "@/app/services/admin/tags.service";
import { getErrorMessage, isConflict } from "@/app/config/api.config";
import { formatPeriod } from "@/app/components/experience/format";
import type { Experience, Tag } from "@/app/types/api";
import { useReadOnly } from "@/app/admin/ReadOnlyContext";
import type { JSX } from "react";
import type { TagWithDomain } from "@/app/types/api";

const EMPTY_FORM: ExperienceFormData = {
  job: "",
  company: "",
  position: 0,
  description: "",
  startDate: "",
  endDate: null,
  tags: [],
};

const toPayload = (form: ExperienceFormData): ExperiencePayload => ({
  ...form,
  endDate: form.endDate || null,
  tags: form.tags.map((tag: Tag) => tag.id).sort((a: number, b: number) => a - b),
});

/**
 * Same content? Both payloads come from `toPayload`, so their keys are in the same order and the
 * tag ids sorted: comparing their JSON is enough (no deep-equal library needed).
 */
const samePayload = (a: ExperiencePayload, b: ExperiencePayload): boolean => JSON.stringify(a) === JSON.stringify(b);

const VISIBLE_TAGS = 4;

/** Ids of the experiences whose period overlaps another one (shown as a warning badge). */
function overlappingIds(experiences: Experience[], today: string = new Date().toISOString().slice(0, 10)): Set<number> {
  const ids = new Set<number>();
  for (const a of experiences) {
    for (const b of experiences) {
      if (a.id >= b.id) continue;
      const aEnd = a.endDate ?? today;
      const bEnd = b.endDate ?? today;
      if (a.startDate < bEnd && b.startDate < aEnd) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }
  }
  return ids;
}

export function ExperienceTab(): JSX.Element {
  const readOnly = useReadOnly();
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [editingExperience, setEditingExperience] = useState<Experience | null>(null);
  const [formData, setFormData] = useState<ExperienceFormData>(EMPTY_FORM);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const fetchExperiences = useCallback(async () => setExperiences(await getExperiences()), []);

  // Initial load: state is only set once the requests resolve
  useEffect(() => {
    Promise.all([getExperiences(), getTags()])
      .then(([loadedExperiences, loadedTags]: [Experience[], TagWithDomain[]]) => {
        setExperiences(loadedExperiences);
        setTags(loadedTags);
      })
      .catch((err: unknown) => setError(getErrorMessage(err, "Impossible de charger les expériences")));
  }, []);

  const resetForm = (): void => {
    setFormData(EMPTY_FORM);
    setEditingExperience(null);
    setFormError("");
    setIsDialogOpen(false);
  };

  const toForm = (experience: Experience): ExperienceFormData => ({
    job: experience.job,
    company: experience.company,
    position: experience.position,
    description: experience.description,
    startDate: experience.startDate,
    endDate: experience.endDate,
    tags: experience.tags,
  });

  const handleEdit = (experience: Experience): void => {
    setDeleteTargetId(null);
    setEditingExperience(experience);
    setFormData(toForm(experience));
    setFormError("");
    setIsDialogOpen(true);
  };

  const isFormValid = Boolean(
    formData.job.trim() &&
      formData.company.trim() &&
      formData.description.trim() &&
      formData.startDate &&
      formData.tags.length > 0,
  );

  const hasEditChanges = editingExperience ? !samePayload(toPayload(formData), toPayload(toForm(editingExperience))) : true;

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    // The submit button is already disabled; this also covers submitting with the Enter key
    if (!isFormValid) return;
    setIsSaving(true);
    setFormError("");
    try {
      const payload = toPayload(formData);
      if (editingExperience) {
        await updateExperience(editingExperience.id, payload, editingExperience.updatedAt);
      } else {
        // Computed on submit (the list may still be loading when the form opens)
        await createExperience({ ...payload, position: nextPosition(experiences) });
      }
      await fetchExperiences();
      resetForm();
    } catch (err) {
      setFormError(getErrorMessage(err, "Impossible d'enregistrer l'expérience"));
      // Changed elsewhere: reload the list, so reopening the form starts from the latest version
      if (isConflict(err)) await fetchExperiences().catch(() => undefined);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: number): Promise<void> => {
    setIsBusy(true);
    try {
      await deleteExperience(id);
      await fetchExperiences();
    } catch (err) {
      setError(getErrorMessage(err, "Impossible de supprimer l'expérience"));
    } finally {
      // Closed once the server has answered, also on error so the message is visible
      setDeleteTargetId(null);
      setIsBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1): Promise<void> => {
    setIsBusy(true);
    try {
      setExperiences(await reorderExperiences(movedIds(experiences, index, direction)));
    } catch (err) {
      setError(getErrorMessage(err, "Impossible de changer l'ordre"));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateTag = async (name: string): Promise<TagWithDomain> => {
    const tag = await createTag(name);
    setTags((current: Tag[]) => [...current, tag].sort((a: Tag, b: Tag) => a.name.localeCompare(b.name)));
    return tag;
  };

  const overlaps = overlappingIds(experiences);
  const count = experiences.length;

  return (
    <AdminPanel
      title="Expériences"
      summary={`${count} expérience${count > 1 ? "s" : ""} au total`}
      action={
        !readOnly && (
          <ExperienceDialog
            isOpen={isDialogOpen}
            onOpenChange={(open: boolean) => (open ? setIsDialogOpen(true) : resetForm())}
            isEditing={Boolean(editingExperience)}
            submitDisabled={isSaving || !isFormValid || !hasEditChanges}
            isSaving={isSaving}
            error={formError}
            formData={formData}
            tags={tags}
            companyNames={[...new Set(experiences.map((experience: Experience) => experience.company))].sort((a: string, b: string) => a.localeCompare(b, "fr"))}
            onFormChange={setFormData}
            onCreateTag={handleCreateTag}
            onSubmit={handleSubmit}
            onReset={resetForm}
          />
        )
      }
    >
      <ErrorBanner message={error} onClose={() => setError("")} className="m-4" />
      {count === 0 ? (
        <p className="p-6 font-display text-base text-slate">Aucune expérience. Ajoutez la première avec le bouton « Nouvelle expérience ».</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Ordre</TableHead>
              <TableHead>Poste</TableHead>
              <TableHead>Entreprise</TableHead>
              <TableHead>Période</TableHead>
              <TableHead>Tags</TableHead>
              {!readOnly && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {experiences.map((experience: Experience, index: number) => (
              <TableRow key={experience.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="w-5 font-mono text-sm text-slate">{index + 1}</span>
                    {!readOnly && (
                      <ReorderButtons
                        name={experience.job}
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
                  <div className="flex flex-col items-start gap-1.5">
                    <span className="font-bold">{experience.job}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {experience.endDate === null && <StatusBadge tone="current">En cours</StatusBadge>}
                      {overlaps.has(experience.id) && <StatusBadge tone="warning">Chevauchement</StatusBadge>}
                    </span>
                  </div>
                </TableCell>
                <TableCell>{experience.company}</TableCell>
                <TableCell className="whitespace-nowrap font-mono text-[13px] text-slate">
                  {formatPeriod(experience.startDate, experience.endDate)}
                </TableCell>
                <TableCell>
                  <TagList names={experience.tags.map((tag: Tag) => tag.name)} label={`Tags de ${experience.job}`} variant="compact" limit={VISIBLE_TAGS} className="gap-1.5" />
                </TableCell>
                {!readOnly && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <EditButton label={`Modifier ${experience.job}`} onClick={() => handleEdit(experience)} />
                      <DeleteButton label={`Supprimer ${experience.job}`} onClick={() => setDeleteTargetId(experience.id)} />
                    </div>
                    {deleteTargetId === experience.id && (
                      <DeleteConfirmDialog
                        question={`Supprimer « ${experience.job} » ?`}
                        detail={`L'expérience chez ${experience.company} sera retirée du site. Cette action est définitive.`}
                        onConfirm={() => handleDelete(experience.id)}
                        onCancel={() => setDeleteTargetId(null)}
                        busy={isBusy}
                      />
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </AdminPanel>
  );
}
