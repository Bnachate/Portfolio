import { api } from '@/app/config/api.config';
import type { ProjectAi } from '@/app/types/api';

export type ProjectAiPayload = Omit<ProjectAi, 'projectId' | 'updatedAt'>;

/** AI section of a project (draft included for the admin), null when it has none. */
export const getProjectAi = (projectId: number): Promise<ProjectAi | null> => api.get<ProjectAi | null>(`/projects/${projectId}/ai`);

/** `expectedUpdatedAt`: version the form was opened with (null: no section yet); the server answers 409 if it changed since. */
export const saveProjectAi = (projectId: number, payload: ProjectAiPayload, expectedUpdatedAt: string | null): Promise<ProjectAi> =>
  api.put<ProjectAi>(`/projects/${projectId}/ai`, { ...payload, expectedUpdatedAt });
