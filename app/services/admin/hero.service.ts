import apiClient, { unwrap } from '@/app/config/api.config';
import type { Hero } from '@/app/types/api';

export const getHero = (): Promise<Hero> => unwrap<Hero>(apiClient.get('/hero'));

/** `expectedUpdatedAt`: version the form was loaded with (null: never saved); the server answers 409 if it changed since. */
export const saveHero = ({ updatedAt, ...hero }: Hero, expectedUpdatedAt?: string | null): Promise<Hero> =>
  unwrap<Hero>(apiClient.put('/hero', { ...hero, expectedUpdatedAt: expectedUpdatedAt === undefined ? updatedAt : expectedUpdatedAt }));
