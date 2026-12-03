import { api } from '@/app/config/api.config';
import type { TagWithDomain, TagWithUsage } from '@/app/types/api';

export const getTags = (): Promise<TagWithDomain[]> => api.get<TagWithDomain[]>('/tags');

/** Tags with the number of experiences and projects using them. */
export const getTagsWithUsage = (): Promise<TagWithUsage[]> => api.get<TagWithUsage[]>('/tags?usage=1');

export const createTag = (name: string, domainId: number | null = null): Promise<TagWithDomain> =>
  api.post<TagWithDomain>('/tags', { name, domainId });

/** Renames a tag and / or changes its domain. */
export const updateTag = (id: number, changes: { name?: string; domainId?: number | null }): Promise<TagWithDomain> =>
  api.patch<TagWithDomain>(`/tags/${id}`, changes);

export const deleteTag = (id: number): Promise<void> => api.delete(`/tags/${id}`);
