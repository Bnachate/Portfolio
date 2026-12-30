/**
 * Shapes returned by the /api routes, derived from server/services/* so the two cannot drift apart.
 * `import type` only: it is erased at build time, no server code reaches the browser.
 */
import type { ContactStatus } from '@/server/db/schema';
import type { CompanyWithUsageDTO } from '@/server/services/companies';
import type { ContactMessageDTO } from '@/server/services/contacts';
import type { ExperienceDTO } from '@/server/services/experiences';
import type { EditableHero, PublicHero } from '@/server/services/hero';
import type { AiSkillDTO, ProjectAiDTO } from '@/server/services/project-ai';
import type { ProjectDTO } from '@/server/services/projects';
import type { SkillDomainDTO } from '@/server/services/skill-domains';
import type { TagDTO, TagWithDomainDTO, TagWithUsageDTO } from '@/server/services/tags';

export type { ContactStatus };
export type Tag = TagDTO;
export type TagWithDomain = TagWithDomainDTO;
export type TagWithUsage = TagWithUsageDTO;
export type SkillDomain = SkillDomainDTO;
export type Project = ProjectDTO;
export type AiSkill = AiSkillDTO;
export type ProjectAi = ProjectAiDTO;
export type Experience = ExperienceDTO;
export type Company = CompanyWithUsageDTO;

/** Dates travel as ISO strings in JSON. */
export type ContactMessage = Omit<ContactMessageDTO, 'createdAt'> & { createdAt: string };

/** The email and the version are only returned to the admin. */
export type Hero = PublicHero & Partial<Pick<EditableHero, 'email' | 'updatedAt'>>;

/** Payload for create/update: tags are sent as ids. */
export type WithTagIds<T extends { tags: Tag[] }> = Omit<T, 'id' | 'tags' | 'updatedAt'> & { tags: number[] };
