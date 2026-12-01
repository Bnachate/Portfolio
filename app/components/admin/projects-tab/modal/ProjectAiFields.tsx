"use client";

import { Plus } from "lucide-react";
import { Button } from "@/app/components/common/Button";
import { Field, FieldGroup } from "@/app/components/common/Field";
import { Input } from "@/app/components/common/input";
import { Switch } from "@/app/components/common/Switch";
import { Textarea } from "@/app/components/common/textarea";
import { DeleteButton, ReorderButtons } from "@/app/components/admin/common/AdminUi";
import type { AiForm, SkillField, SkillForm } from "../useProjectAi";
import type { ChangeEvent, JSX } from "react";

const MAX_SKILLS = 30;
const LIST_HINT = "Une ligne vide sépare deux paragraphes ; une ligne commençant par « - » devient une puce.";

type TextField = Exclude<keyof AiForm, "published" | "skills">;

/** "IA" tab of the project dialog: how the project was built with AI. */
export function ProjectAiFields({ form, onChange }: { form: AiForm; onChange: (form: AiForm) => void }): JSX.Element {
  const text = (field: TextField) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => onChange({ ...form, [field]: e.target.value });
  const setSkills = (skills: SkillForm[]): void => onChange({ ...form, skills });
  const editSkill = (key: number, field: SkillField) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void =>
    setSkills(form.skills.map((row: SkillForm) => (row.key === key ? { ...row, [field]: e.target.value } : row)));

  const addSkill = (): void => {
    const key = form.skills.reduce((max: number, row: SkillForm) => Math.max(max, row.key + 1), 0);
    setSkills([...form.skills, { key, skill: "", title: "", description: "", url: "" }]);
  };

  const moveSkill = (index: number, direction: -1 | 1): void => {
    const moved = [...form.skills];
    const [row]: SkillForm[] = moved.splice(index, 1);
    if (row) moved.splice(index + direction, 0, row);
    setSkills(moved);
  };

  return (
    <div className="space-y-6">
      <Switch
        id="ai-published"
        checked={form.published}
        onChange={(published: boolean) => onChange({ ...form, published })}
        label="Publiée"
        description="Désactivée, la section IA reste un brouillon invisible pour les visiteurs."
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
                <DeleteButton label={`Retirer ${name}`} onClick={() => setSkills(form.skills.filter((other: SkillForm) => other.key !== row.key))} />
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
    </div>
  );
}
