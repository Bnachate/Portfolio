import { desc, eq, lt } from 'drizzle-orm';
import { CONTACT_RETENTION_MONTHS } from '@/app/config/content';
import { db } from '../db';
import { contactMessages, type ContactStatus } from '../db/schema';
import { HttpError } from '../http';

/** A message as the admin sees it (the IP hash and timestamps of the row stay private). */
export type ContactMessageDTO = {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: ContactStatus;
  createdAt: Date;
};

const publicColumns = {
  id: contactMessages.id,
  name: contactMessages.name,
  email: contactMessages.email,
  subject: contactMessages.subject,
  message: contactMessages.message,
  status: contactMessages.status,
  createdAt: contactMessages.createdAt,
};

// How long a message is kept (app/config/content.ts, also shown to visitors)
export { CONTACT_RETENTION_MONTHS };

/** First day of the retention window: older messages are deleted. */
export function retentionLimit(now: Date = new Date()): Date {
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - CONTACT_RETENTION_MONTHS);
  return limit;
}

/**
 * Personal data is not kept longer than needed (GDPR): messages older than the retention
 * period are deleted. Runs whenever messages are read or written, so no scheduled job is needed.
 */
export async function purgeExpiredContacts(now: Date = new Date()): Promise<number> {
  const deleted = await db.delete(contactMessages).where(lt(contactMessages.createdAt, retentionLimit(now))).returning({ id: contactMessages.id });
  return deleted.length;
}

export async function listContacts(): Promise<ContactMessageDTO[]> {
  await purgeExpiredContacts();
  return db.select(publicColumns).from(contactMessages).orderBy(desc(contactMessages.createdAt));
}

// subject stays nullable in the database for messages sent before it became required
export async function createContact(input: { name: string; email: string; subject: string; message: string }): Promise<{ id: number } | undefined> {
  const [contact] = await db
    .insert(contactMessages)
    .values(input)
    .returning({ id: contactMessages.id });
  await purgeExpiredContacts();
  return contact;
}

export async function updateContactStatus(id: number, status: ContactStatus): Promise<ContactMessageDTO> {
  const [contact] = await db
    .update(contactMessages)
    .set({ status })
    .where(eq(contactMessages.id, id))
    .returning(publicColumns);
  if (!contact) throw new HttpError(404, 'Message introuvable');
  return contact;
}

export async function deleteContact(id: number): Promise<void> {
  const deleted = await db.delete(contactMessages).where(eq(contactMessages.id, id)).returning({ id: contactMessages.id });
  if (deleted.length === 0) throw new HttpError(404, 'Message introuvable');
}
