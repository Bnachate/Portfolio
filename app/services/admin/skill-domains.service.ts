import { api } from '@/app/config/api.config';
import type { SkillDomain } from '@/app/types/api';

/** Skill domains in display order. */
export const getSkillDomains = (): Promise<SkillDomain[]> => api.get<SkillDomain[]>('/skill-domains');

export const createSkillDomain = (name: string): Promise<SkillDomain> => api.post<SkillDomain>('/skill-domains', { name });

export const renameSkillDomain = (id: number, name: string): Promise<SkillDomain> => api.patch<SkillDomain>(`/skill-domains/${id}`, { name });

/** Its tags move to "Autres". */
export const deleteSkillDomain = (id: number): Promise<void> => api.delete(`/skill-domains/${id}`);

/** Saves a new display order (every domain id, in order) and returns the reordered list. */
export const reorderSkillDomains = (ids: number[]): Promise<SkillDomain[]> => api.put<SkillDomain[]>('/skill-domains/order', { ids });
