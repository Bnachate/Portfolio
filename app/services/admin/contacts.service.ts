import { api } from '@/app/config/api.config';
import type { ContactMessage, ContactStatus } from '@/app/types/api';

export const getContacts = (): Promise<ContactMessage[]> => api.get<ContactMessage[]>('/contacts');

export const updateContactStatus = (id: number, status: ContactStatus): Promise<ContactMessage> =>
  api.patch<ContactMessage>(`/contacts/${id}`, { status });

export const deleteContact = (id: number): Promise<void> => api.delete(`/contacts/${id}`);

/** Public: used by the contact form. */
export type ContactPayload = { name: string; email: string; subject: string; message: string; website?: string };

export const sendContactMessage = (payload: ContactPayload): Promise<null> => api.post<null>('/contacts', payload);
