import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  type ExtraConfigColumn,
} from 'drizzle-orm/pg-core';
import { relations, type TableRelationsHelpers } from 'drizzle-orm';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  ...timestamps,
});

// One row per logged-in browser. The session token names its row: logging out deletes it,
// so a copied token stops working at once. Only a hash of the session id is stored.
export const sessions = pgTable(
  'sessions',
  {
    idHash: text('id_hash').primaryKey(),
    userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table: { userId: ExtraConfigColumn }) => [index('sessions_user_id_idx').on(table.userId)],
);

// Groups of skills on the "Compétences" page, in display order
export const skillDomains = pgTable('skill_domains', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  position: integer('position').notNull().default(0),
  ...timestamps,
});

export const tags = pgTable('tags', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  // Group on the "Compétences" page; null = "Autres". Deleting a domain moves its tags to "Autres".
  domainId: integer('domain_id').references(() => skillDomains.id, { onDelete: 'set null' }),
  ...timestamps,
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  projectImageUrl: text('project_image_url').notNull(),
  githubUrl: text('github_url'),
  demoUrl: text('demo_url'),
  position: integer('position').notNull().default(0),
  // Case study (optional): shown on /projets/[id]; placeholders are displayed while empty
  kind: text('kind'), // e.g. "Projet personnel"
  scope: text('scope'), // e.g. "Full-stack"
  role: text('role'), // e.g. "Conception et développement"
  context: text('context'),
  achievements: text('achievements'), // one achievement per line
  results: text('results'),
  ...timestamps,
});

export const projectTags = pgTable(
  'project_tags',
  {
    projectId: integer('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t: { projectId: ExtraConfigColumn; tagId: ExtraConfigColumn }) => [primaryKey({ columns: [t.projectId, t.tagId] })],
);

// How a project was built with AI: at most one section per project, shown on its card once published.
// Texts: paragraphs separated by a blank line; lines starting with "- " become a bulleted list.
export const projectAi = pgTable('project_ai', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .unique()
    .references(() => projects.id, { onDelete: 'cascade' }),
  published: boolean('published').notNull().default(false),
  intro: text('intro'),
  method: text('method'),
  guardrails: text('guardrails'),
  mistake: text('mistake'),
  // Instructions given to the AI (e.g. the CLAUDE.md of the repository)
  guidelinesUrl: text('guidelines_url'),
  ...timestamps,
});

// Skills (commands) used in an AI section. Not the skills of the "Compétences" page, which are the tags.
// Always saved with their section, whose updated_at covers them.
export const aiSkills = pgTable(
  'ai_skills',
  {
    id: serial('id').primaryKey(),
    aiId: integer('ai_id').notNull().references(() => projectAi.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
    skill: text('skill').notNull(), // e.g. "/ship"
    title: text('title').notNull(), // e.g. "Livrer"
    description: text('description').notNull(),
    url: text('url'),
  },
  (table: { aiId: ExtraConfigColumn }) => [index('ai_skills_ai_id_idx').on(table.aiId)],
);

// Employers: one card on the "Expérience" page, and a page with their context and the positions held there
export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  // URL segment of /experience/[slug], derived from the name
  slug: text('slug').notNull().unique(),
  // Short line on the card, e.g. "AdTech · Data marketing"
  sector: text('sector'),
  websiteUrl: text('website_url'),
  // Square logo (http(s) URL or a path of this site such as /logos/weborama.png); null = initials
  logoUrl: text('logo_url'),
  // Paragraphs separated by a blank line; lines starting with "- " become a bulleted list
  context: text('context'),
  ...timestamps,
});

export const experiences = pgTable('experiences', {
  id: serial('id').primaryKey(),
  job: text('job').notNull(),
  // Deprecated copy of the company name, still written for the deploy that adds companyId; drop it in a later migration
  company: text('company').notNull(),
  // An employer cannot be deleted while a position points to it
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id, { onDelete: 'restrict' }),
  description: text('description').notNull(),
  // Stored as DATE, exchanged as 'YYYY-MM-DD' strings
  startDate: date('start_date', { mode: 'string' }).notNull(),
  endDate: date('end_date', { mode: 'string' }),
  position: integer('position').notNull().default(0),
  ...timestamps,
});

export const experienceTags = pgTable(
  'experience_tags',
  {
    experienceId: integer('experience_id').notNull().references(() => experiences.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t: { experienceId: ExtraConfigColumn; tagId: ExtraConfigColumn }) => [primaryKey({ columns: [t.experienceId, t.tagId] })],
);

export const CONTACT_STATUSES = ['new', 'read', 'done'] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject'),
  message: text('message').notNull(),
  status: text('status', { enum: CONTACT_STATUSES }).notNull().default('new'),
  ...timestamps,
});

// One row per rate-limited action (e.g. a contact form submission).
// `key` is "<action>:<hashed client IP>": raw IP addresses are never stored.
export const rateLimitHits = pgTable(
  'rate_limit_hits',
  {
    id: serial('id').primaryKey(),
    key: text('key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table: { key: ExtraConfigColumn; createdAt: ExtraConfigColumn }) => [index('rate_limit_hits_key_created_at_idx').on(table.key, table.createdAt)],
);

// Single-row table holding the editable hero section (id is always 1)
export const hero = pgTable('hero', {
  id: integer('id').primaryKey().default(1),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  description: text('description').notNull(),
  primaryButtonText: text('primary_button_text').notNull(),
  primaryButtonUrl: text('primary_button_url').notNull(),
  secondaryButtonText: text('secondary_button_text').notNull(),
  secondaryButtonUrl: text('secondary_button_url').notNull(),
  githubUrl: text('github_url').notNull(),
  linkedinUrl: text('linkedin_url').notNull(),
  email: text('email').notNull(),
  // Availability indicator above the hero title (amber dot + short sentence)
  availabilityEnabled: boolean('availability_enabled').notNull().default(true),
  availabilityText: text('availability_text').notNull().default('Ouvert aux opportunités, Île-de-France'),
  ...timestamps,
});

export const projectsRelations = relations(projects, ({ many }: TableRelationsHelpers<'projects'>) => ({
  projectTags: many(projectTags),
}));

export const companiesRelations = relations(companies, ({ many }: TableRelationsHelpers<'companies'>) => ({
  experiences: many(experiences),
}));

export const experiencesRelations = relations(experiences, ({ one, many }: TableRelationsHelpers<'experiences'>) => ({
  companyRef: one(companies, { fields: [experiences.companyId], references: [companies.id] }),
  experienceTags: many(experienceTags),
}));

export const tagsRelations = relations(tags, ({ many }: TableRelationsHelpers<'tags'>) => ({
  projectTags: many(projectTags),
  experienceTags: many(experienceTags),
}));

export const projectTagsRelations = relations(projectTags, ({ one }: TableRelationsHelpers<'project_tags'>) => ({
  project: one(projects, { fields: [projectTags.projectId], references: [projects.id] }),
  tag: one(tags, { fields: [projectTags.tagId], references: [tags.id] }),
}));

export const experienceTagsRelations = relations(experienceTags, ({ one }: TableRelationsHelpers<'experience_tags'>) => ({
  experience: one(experiences, { fields: [experienceTags.experienceId], references: [experiences.id] }),
  tag: one(tags, { fields: [experienceTags.tagId], references: [tags.id] }),
}));
