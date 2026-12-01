/** Shapes returned by the /api routes (mirrors server/services/*). */

export interface Tag {
  id: number;
  name: string;
}

/** A tag listed on its own (GET /api/tags), with the domain used to group skills. */
export interface TagWithDomain extends Tag {
  /** Id of its skill domain; null = "Autres". */
  domainId: number | null;
}

export interface TagWithUsage extends TagWithDomain {
  experienceCount: number;
  projectCount: number;
}

/** A group of skills on the "Compétences" page (GET /api/skill-domains), in display order. */
export interface SkillDomain {
  id: number;
  name: string;
  position: number;
}

export interface Project {
  id: number;
  title: string;
  description: string;
  projectImageUrl: string;
  githubUrl: string | null;
  demoUrl: string | null;
  position: number;
  // Case study, null while not written yet
  kind: string | null;
  scope: string | null;
  role: string | null;
  context: string | null;
  achievements: string | null; // one achievement per line
  results: string | null;
  tags: Tag[];
  /** Version of the row (ISO date), sent back when saving the edit form */
  updatedAt: string;
}

/** A command or skill used with the AI on a project, in display order. */
export interface AiSkill {
  skill: string;
  title: string;
  description: string;
  url: string | null;
}

/** AI section of a project (GET /api/projects/[id]/ai): drafts are only returned to the admin. */
export interface ProjectAi {
  projectId: number;
  published: boolean;
  intro: string | null;
  method: string | null;
  guardrails: string | null;
  mistake: string | null;
  guidelinesUrl: string | null;
  skills: AiSkill[];
  /** Version of the section (ISO date), sent back when saving the edit form */
  updatedAt: string;
}

export interface Experience {
  id: number;
  job: string;
  company: string; // name of the employer, typed freely in the admin
  companyId: number;
  companySlug: string; // URL segment of /experience/[slug]
  companyLogoUrl: string | null; // logo of the employer, null = initials
  description: string;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD, null = current position
  position: number;
  tags: Tag[];
  /** Version of the row (ISO date), sent back when saving the edit form */
  updatedAt: string;
}

/** Employer edited in the admin "Entreprises" tab (created by typing its name on a position). */
export interface Company {
  id: number;
  name: string;
  slug: string;
  sector: string | null;
  websiteUrl: string | null;
  logoUrl: string | null; // square logo, null = initials
  context: string | null;
  experienceCount: number;
  /** Version of the row (ISO date), sent back when saving the edit form */
  updatedAt: string;
}

export type ContactStatus = 'new' | 'read' | 'done';

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: ContactStatus;
  createdAt: string;
}

export interface Hero {
  title: string;
  subtitle: string;
  description: string;
  primaryButtonText: string;
  primaryButtonUrl: string;
  secondaryButtonText: string;
  secondaryButtonUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  email?: string; // Only returned to the admin
  availabilityEnabled: boolean;
  availabilityText: string;
  /** Admin only: version (ISO date) sent back when saving, null while the hero was never saved */
  updatedAt?: string | null;
}

/** Payload for create/update: tags are sent as ids. */
export type WithTagIds<T extends { tags: Tag[] }> = Omit<T, 'id' | 'tags' | 'updatedAt'> & { tags: number[] };
