"use client";

import { useRef, useState } from "react";
import { getProjectAi, saveProjectAi, type ProjectAiPayload } from "@/app/services/admin/project-ai.service";
import { getErrorMessage } from "@/app/config/api.config";
import type { AiSkill, ProjectAi } from "@/app/types/api";

// `key` identifies a row while it is moved or removed; skills have no id, they are saved as a whole list
export type SkillForm = { key: number; skill: string; title: string; description: string; url: string };
export type SkillField = Exclude<keyof SkillForm, "key">;

export type AiForm = {
  published: boolean;
  intro: string;
  method: string;
  guardrails: string;
  mistake: string;
  guidelinesUrl: string;
  skills: SkillForm[];
};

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

const toPayload = (form: AiForm): ProjectAiPayload => ({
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
});

// `required` lets whitespace-only values through, and is not checked at all in the hidden tab
type RequiredField = { field: SkillField; label: string };
const REQUIRED_SKILL_FIELDS: RequiredField[] = [
  { field: "skill", label: "Skill" },
  { field: "title", label: "Titre" },
  { field: "description", label: "Description" },
];

export type ProjectAiState = {
  /** null while loading, or when the loading failed (never an empty form that could overwrite the section) */
  form: AiForm | null;
  loadError: string;
  setForm: (form: AiForm) => void;
  load: (projectId: number) => void;
  startEmpty: () => void;
  isDirty: boolean;
  /** Message of the first skill with a blank required field, or null */
  invalid: () => string | null;
  save: (projectId: number) => Promise<void>;
};

/** AI section of the project open in the dialog: loading, edition and saving. */
export function useProjectAi(): ProjectAiState {
  const [form, setForm] = useState<AiForm | null>(null);
  const [saved, setSaved] = useState("");
  // Version loaded, null while the project has no section
  const [version, setVersion] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  // The answer of a dialog closed meanwhile is ignored
  const request = useRef(0);

  const show = (ai: ProjectAi | null): void => {
    const next = toForm(ai);
    setForm(next);
    setSaved(JSON.stringify(toPayload(next)));
    setVersion(ai?.updatedAt ?? null);
  };

  const load = (projectId: number): void => {
    const id = ++request.current;
    setForm(null);
    setLoadError("");
    getProjectAi(projectId)
      .then((ai: ProjectAi | null) => {
        if (id === request.current) show(ai);
      })
      .catch((err: unknown) => {
        if (id === request.current) setLoadError(getErrorMessage(err, "Impossible de charger la section IA"));
      });
  };

  const startEmpty = (): void => {
    request.current += 1;
    setLoadError("");
    show(null);
  };

  return {
    form,
    loadError,
    setForm,
    load,
    startEmpty,
    isDirty: form !== null && JSON.stringify(toPayload(form)) !== saved,
    invalid: (): string | null => {
      for (const [index, row] of (form?.skills ?? []).entries()) {
        const blank = REQUIRED_SKILL_FIELDS.find(({ field }: RequiredField) => !row[field].trim());
        if (blank) return `Skill ${index + 1}, champ requis : ${blank.label}`;
      }
      return null;
    },
    save: async (projectId: number): Promise<void> => {
      if (!form) return;
      show(await saveProjectAi(projectId, toPayload(form), version));
    },
  };
}
