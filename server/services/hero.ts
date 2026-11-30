import { eq, getTableColumns } from 'drizzle-orm';
import { assertUnchanged } from './concurrency';
import type { z } from 'zod';
import { db, type Transaction } from '../db';
import { hero } from '../db/schema';
import type { heroSchema, saveHeroSchema } from '../validation';

export type HeroDTO = z.infer<typeof heroSchema>;

// Shown until the hero is saved once from the admin
export const DEFAULT_HERO: HeroDTO = {
  title: 'Développeur Full-Stack',
  subtitle: "6 ans d'expérience · Vue.js, React, Node.js, Java",
  description:
    "Je conçois et développe des applications web de bout en bout : interfaces en Vue.js et React, API REST en Node.js et Java / Spring Boot. Attaché à la qualité du code, aux tests et à l'expérience utilisateur, j'aime participer aux choix d'architecture et partager mes connaissances avec l'équipe.",
  primaryButtonText: 'Me contacter',
  primaryButtonUrl: '/contact',
  secondaryButtonText: 'Voir mes projets',
  secondaryButtonUrl: '/projets',
  githubUrl: 'https://github.com/Bnachate',
  linkedinUrl: 'https://www.linkedin.com/in/brahim-nachate/',
  email: 'nachate.brahim@gmail.com',
  availabilityEnabled: true,
  availabilityText: 'Ouvert aux opportunités, Île-de-France',
};

// Every column except technical ones
const heroColumns = Object.fromEntries(
  Object.entries(getTableColumns(hero)).filter(([key]: [string, unknown]) => !['id', 'createdAt', 'updatedAt'].includes(key)),
) as Omit<ReturnType<typeof getTableColumns<typeof hero>>, 'id' | 'createdAt' | 'updatedAt'>;

export async function getHero(): Promise<HeroDTO> {
  const [row] = await db.select(heroColumns).from(hero).where(eq(hero.id, 1)).limit(1);
  return row ?? DEFAULT_HERO;
}

/** Hero without the contact email: what visitors may see (the email stays admin-only). */
export type PublicHero = Omit<HeroDTO, 'email'>;

export async function getPublicHero(): Promise<PublicHero> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { email, ...publicHero } = await getHero();
  return publicHero;
}

/** The hero as the admin edits it: with its version, null while it was never saved (defaults shown). */
export type EditableHero = HeroDTO & { updatedAt: string | null };

export async function getEditableHero(): Promise<EditableHero> {
  const [row] = await db.select({ ...heroColumns, updatedAt: hero.updatedAt }).from(hero).where(eq(hero.id, 1)).limit(1);
  return row ? { ...row, updatedAt: row.updatedAt.toISOString() } : { ...DEFAULT_HERO, updatedAt: null };
}

export async function saveHero({ expectedUpdatedAt, ...data }: z.infer<typeof saveHeroSchema>): Promise<EditableHero> {
  await db.transaction(async (tx: Transaction) => {
    // Locks the row until the end of the transaction, so two saves cannot both pass the check
    const [current] = await tx.select({ updatedAt: hero.updatedAt }).from(hero).where(eq(hero.id, 1)).for('update');
    assertUnchanged(current?.updatedAt ?? null, expectedUpdatedAt, "La section d'accueil a été modifiée");
    await tx
      .insert(hero)
      .values({ id: 1, ...data })
      .onConflictDoUpdate({ target: hero.id, set: { ...data, updatedAt: new Date() } });
  });
  return getEditableHero();
}
