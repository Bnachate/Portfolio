import { api } from '@/app/config/api.config';

export const login = (email: string, password: string): Promise<{ id: number; email: string; name: string }> =>
  api.post<{ id: number; email: string; name: string }>('/auth/login', { email, password });

export const logout = (): Promise<null> => api.post<null>('/auth/logout');
