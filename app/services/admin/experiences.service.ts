import { api } from '@/app/config/api.config';
import type { Experience, WithTagIds } from '@/app/types/api';

// The company is sent by name: the server links it to its employer (or creates one)
export type ExperiencePayload = Omit<WithTagIds<Experience>, 'companyId' | 'companySlug' | 'companyLogoUrl'>;

export const getExperiences = (): Promise<Experience[]> => api.get<Experience[]>('/experiences');

export const createExperience = (payload: ExperiencePayload): Promise<Experience> => api.post<Experience>('/experiences', payload);

/** `expectedUpdatedAt`: version the form was opened with; the server answers 409 if the position changed since. */
export const updateExperience = (id: number, payload: Partial<ExperiencePayload>, expectedUpdatedAt?: string): Promise<Experience> =>
  api.patch<Experience>(`/experiences/${id}`, { ...payload, expectedUpdatedAt });

export const deleteExperience = (id: number): Promise<void> => api.delete(`/experiences/${id}`);

/** Saves a new display order (every experience id, in order) and returns the reordered list. */
export const reorderExperiences = (ids: number[]): Promise<Experience[]> => api.put<Experience[]>('/experiences/order', { ids });
