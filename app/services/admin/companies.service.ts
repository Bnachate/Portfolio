import { api } from '@/app/config/api.config';
import type { Company } from '@/app/types/api';

export type CompanyPayload = Partial<Pick<Company, 'name' | 'sector' | 'websiteUrl' | 'logoUrl' | 'context'>>;

/** Every company with its number of positions, sorted by name. */
export const getCompanies = (): Promise<Company[]> => api.get<Company[]>('/companies');

/** `expectedUpdatedAt`: version the form was opened with; the server answers 409 if the company changed since. */
export const updateCompany = (id: number, payload: CompanyPayload, expectedUpdatedAt?: string): Promise<Omit<Company, 'experienceCount'>> =>
  api.patch<Omit<Company, 'experienceCount'>>(`/companies/${id}`, { ...payload, expectedUpdatedAt });

/** Refused (409) while a position points to the company. */
export const deleteCompany = (id: number): Promise<void> => api.delete(`/companies/${id}`);
