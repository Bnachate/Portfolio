"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/app/components/common/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/app/components/common/dialog";
import { ErrorBanner } from "@/app/components/common/ErrorBanner";
import { Field, FieldGroup } from "@/app/components/common/Field";
import { Input } from "@/app/components/common/input";
import { Switch } from "@/app/components/common/Switch";
import { Textarea } from "@/app/components/common/textarea";
import { DeleteButton, ReorderButtons } from "@/app/components/admin/common/AdminUi";
import { getProjectAi, saveProjectAi } from "@/app/services/admin/project-ai.service";
import { getErrorMessage } from "@/app/config/api.config";
import type { AiSkill, ProjectAi } from "@/app/types/api";
import type { ChangeEvent, FormEvent, JSX } from "react";

const MAX_SKILLS = 30;
const LIST_HINT = "Une ligne vide sépare deux paragraphes ; une ligne commençant par « - » devient une puce.";

// `key` identifies a row while it is moved or removed; skills have no id, they are saved as a whole list
type SkillForm = { key: number; skill: string; title: string; description: string; url: string };
type SkillField = Exclude<keyof SkillForm, "key">;

type AiForm = {
  published: boolean;
  intro: string;
  method: string;
  guardrails: string;
  mistake: string;
  guidelinesUrl: string;
  skills: SkillForm[];
};
type TextField = Exclude<keyof AiForm, "published" | "skills">;

const toForm = (ai: ProjectAi | null): AiForm => ({
  published: ai?.published ?? false,
  intro: ai?.intro ?? "",
  method: ai?.method ?? "",
  guardrails: ai?.guardrails ?? "",
  mistake: ai?.mistake ?? "",
  guidelinesUrl: ai?.guidelinesUrl ?? "",
  skills: (ai?.skills ?? []).map((skill: AiSkill, key: number) => ({ key, skill: skill.skill, title: skill.title, description: skill.description, url: skill.url ?? "" })),
});

const orNull = (value: string): string | null => value.trim() || null;

// `required` lets whitespace-only values through: checked before calling the API
const REQUIRED_SKILL_FIELDS: { field: SkillField; label: string }[] = [
  { field: "skill", label: "Skill" },
  { field: "title", label: "Titre" },
  { field: "description", label: "Description" },
];

/** AI section of one project: texts and skills, saved together. Mount it to open it. */
export function ProjectAiDialog({ projectId, projectTitle, onClose }: { projectId: number; projectTitle: string; onClose: () => void }): JSX.Element {
  const [form, setForm] = useState<AiForm | null>(null);
  // Version loaded, null while the project has no section
  const [version, setVersion] = useState<string | null>(null);
  const [nextKey, setNextKey] = useState(0);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getProjectAi(projectId)
      .then((ai: ProjectAi | null) => {
        setForm(toForm(ai));
        setVersion(ai?.updatedAt ?? null);
        setNextKey(ai?.skills.length ?? 0);
      })
      .catch((err: unknown) => setError(getErrorMessage(err, "Impossible de charger la section IA")));
  }, [projectId]);

  const text = (field: TextField) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void =>
    setForm((current: AiForm | null) => current && { ...current, [field]: e.target.value });

  const setSkills = (update: (skills: SkillForm[]) => SkillForm[]): void =>
    setForm((current: AiForm | null) => current && { ...current, skills: update(current.skills) });

  const editSkill = (key: number, field: SkillField) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void =>
    setSkills((skills: SkillForm[]) => skills.map((row: SkillForm) => (row.key === key ? { ...row, [field]: e.target.value } : row)));

  const addSkill = (): void => {
    setSkills((skills: SkillForm[]) => [...skills, { key: nextKey, skill: "", title: "", description: "", url: "" }]);
    setNextKey(nextKey + 1);
  };

  const moveSkill = (index: number, direction: -1 | 1): void =>
    setSkills((skills: SkillForm[]) => {
      const moved = [...skills];
      const [row]: SkillForm[] = moved.splice(index, 1);
      if (row) moved.splice(index + direction, 0, row);
      return moved;
    });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!form) return;
    for (const [index, row] of form.skills.entries()) {
      const blank = REQUIRED_SKILL_FIELDS.find(({ field }: { field: SkillField; label: string }) => !row[field].trim());
      if (blank) {
        setError(`Skill ${index + 1}, champ requis : ${blank.label}`);
        return;
      }
    }
    setIsSaving(true);
    setError("");
    try {
      await saveProjectAi(
        projectId,
        {
          published: form.published,
          intro: orNull(form.intro),
          method: orNull(form.method),
          guardrails: orNull(form.guardrails),
          mistake: orNull(form.mistake),
          guidelinesUrl: orNull(form.guidelinesUrl),
          skills: form.skills.map(({ skill, title, description, url }: SkillForm) => ({
            skill: skill.trim(),
            title: title.trim(),
            description: description.trim(),
            url: orNull(url),
          })),
        },
        version,
      );
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Impossible d'enregistrer la section IA"));
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open: boolean) => !open && !isSaving && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Section IA de {projectTitle}</DialogTitle>
          <DialogDescription>Comment ce projet a été construit avec l&apos;IA. Un champ laissé vide n&apos;est pas affiché sur le site.</DialogDescription>
        </DialogHeader>

        {!form ? (
          <>
            <ErrorBanner message={error} />
            {!error && <p className="font-display text-slate">Chargement...</p>}
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <Switch
              id="ai-published"
              checked={form.published}
              onChange={(published: boolean) => setForm({ ...form, published })}
              label="Publiée"
              description="Désactivée, la section reste un brouillon invisible pour les visiteurs."
            />

            <FieldGroup title="Textes">
              <Field id="ai-intro" label="Introduction">
                <Textarea id="ai-intro" rows={2} value={form.intro} onChange={text("intro")} maxLength={500} />
              </Field>
              <Field id="ai-method" label="La méthode" hint={LIST_HINT}>
                <Textarea id="ai-method" rows={7} value={form.method} onChange={text("method")} maxLength={5000} />
              </Field>
              <Field id="ai-guardrails" label="Les garde-fous" hint={LIST_HINT}>
                <Textarea id="ai-guardrails" rows={5} value={form.guardrails} onChange={text("guardrails")} maxLength={3000} />
              </Field>
              <Field id="ai-mistake" label="Un exemple d'erreur" hint={LIST_HINT}>
                <Textarea id="ai-mistake" rows={4} value={form.mistake} onChange={text("mistake")} maxLength={3000} />
              </Field>
              <Field id="ai-guidelines" label="Lien des consignes données à l'IA">
                <Input id="ai-guidelines" type="url" value={form.guidelinesUrl} onChange={text("guidelinesUrl")} placeholder="https://github.com/..." />
              </Field>
            </FieldGroup>

            <FieldGroup title="Skills utilisées">
              {form.skills.length === 0 && <p className="font-display text-base text-slate">Aucune skill.</p>}
              {form.skills.map((row: SkillForm, index: number) => {
                const name = row.skill.trim() || `la skill ${index + 1}`;
                const id = (field: SkillField): string => `ai-skill-${row.key}-${field}`;
                return (
                  <fieldset key={row.key} className="flex min-w-0 flex-col gap-4 rounded-lg border border-line p-4">
                    <legend className="px-1 font-display text-base font-semibold">Skill {index + 1}</legend>
                    <div className="flex items-center justify-between gap-4">
                      <ReorderButtons
                        name={name}
                        onUp={() => moveSkill(index, -1)}
                        onDown={() => moveSkill(index, 1)}
                        isFirst={index === 0}
                        isLast={index === form.skills.length - 1}
                      />
                      <DeleteButton label={`Retirer ${name}`} onClick={() => setSkills((skills: SkillForm[]) => skills.filter((other: SkillForm) => other.key !== row.key))} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id={id("skill")} label="Skill">
                        <Input id={id("skill")} value={row.skill} onChange={editSkill(row.key, "skill")} maxLength={60} placeholder="/ship" required />
                      </Field>
                      <Field id={id("title")} label="Titre">
                        <Input id={id("title")} value={row.title} onChange={editSkill(row.key, "title")} maxLength={100} placeholder="Livrer" required />
                      </Field>
                    </div>
                    <Field id={id("description")} label="Description">
                      <Textarea id={id("description")} rows={2} value={row.description} onChange={editSkill(row.key, "description")} maxLength={500} required />
                    </Field>
                    <Field id={id("url")} label="Lien (facultatif)">
                      <Input id={id("url")} type="url" value={row.url} onChange={editSkill(row.key, "url")} placeholder="https://..." />
                    </Field>
                  </fieldset>
                );
              })}
              <Button variant="outline" onClick={addSkill} disabled={form.skills.length >= MAX_SKILLS} className="self-start">
                <Plus size={20} aria-hidden="true" />
                Ajouter une skill
              </Button>
            </FieldGroup>

            {/* Next to the buttons: the form is long, an error at the top would be out of sight */}
            <ErrorBanner message={error} />
            <DialogFooter className="pt-2">
              <Button variant="outline" onClick={onClose} disabled={isSaving}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
