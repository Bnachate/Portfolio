import { api } from '@/app/config/api.config';
import type { Project, WithTagIds } from '@/app/types/api';

export type ProjectPayload = WithTagIds<Project>;

export const getProjects = (): Promise<Project[]> => api.get<Project[]>('/projects');

export const createProject = (payload: ProjectPayload): Promise<Project> => api.post<Project>('/projects', payload);

/** `expectedUpdatedAt`: version the form was opened with; the server answers 409 if the project changed since. */
export const updateProject = (id: number, payload: Partial<ProjectPayload>, expectedUpdatedAt?: string): Promise<Project> =>
  api.patch<Project>(`/projects/${id}`, { ...payload, expectedUpdatedAt });

export const deleteProject = (id: number): Promise<void> => api.delete(`/projects/${id}`);

/** Saves a new display order (every project id, in order) and returns the reordered list. */
export const reorderProjects = (ids: number[]): Promise<Project[]> => api.put<Project[]>('/projects/order', { ids });
