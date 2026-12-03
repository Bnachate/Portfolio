import { api } from '@/app/config/api.config';
import type { Hero } from '@/app/types/api';

export const getHero = (): Promise<Hero> => api.get<Hero>('/hero');

/** `expectedUpdatedAt`: version the form was loaded with (null: never saved); the server answers 409 if it changed since. */
export const saveHero = ({ updatedAt, ...hero }: Hero, expectedUpdatedAt?: string | null): Promise<Hero> =>
  api.put<Hero>('/hero', { ...hero, expectedUpdatedAt: expectedUpdatedAt === undefined ? updatedAt : expectedUpdatedAt });
