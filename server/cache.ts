import { revalidateTag, unstable_cache } from 'next/cache';
import { handler } from './http';
import { getPublicHero } from './services/hero';
import { findProject, listProjects } from './services/projects';
import { findEmployer, listEmployers, listExperiences } from './services/experiences';
import { listTags } from './services/tags';
import { listSkillDomains } from './services/skill-domains';

/**
 * Cache of the public pages' data. Content changes a few times a month, only through the admin:
 * visitors get it from the Next.js data cache instead of querying the database on every visit
 * (no wait for a sleeping database). Every admin write expires it at once (`contentHandler`).
 *
 * Only data visitors may see goes through here (public hero, no email). The admin API keeps
 * reading the services directly, so the admin always sees the database as it is.
 */
export const PUBLIC_CONTENT_TAG = 'public-content';

// One cache per deployment: a new version of the code never reads data shaped by the previous one
const DEPLOYMENT = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? 'local';

function cached<A extends unknown[], R>(name: string, read: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  // Safety net: changes made outside the admin (content:sync, migrations) show up within the hour
  return unstable_cache(read, [name, DEPLOYMENT], { tags: [PUBLIC_CONTENT_TAG], revalidate: 3600 });
}

export const getCachedPublicHero = cached('public-hero', getPublicHero);
export const listCachedProjects = cached('projects', listProjects);
export const findCachedProject = cached('project', findProject);
export const listCachedExperiences = cached('experiences', listExperiences);
export const listCachedEmployers = cached('employers', listEmployers);
export const findCachedEmployer = cached('employer', findEmployer);
export const listCachedTags = cached('tags', listTags);
export const listCachedSkillDomains = cached('skill-domains', listSkillDomains);

/** Expires the public pages' data now: the next visit reads the database again. */
export function revalidatePublicContent(): void {
  revalidateTag(PUBLIC_CONTENT_TAG, { expire: 0 });
}

/**
 * `handler()` for the routes that edit what the public pages show: after a successful write
 * (any method but GET / HEAD), the public cache is expired so visitors see the change at once.
 */
export function contentHandler<C extends { params: Promise<object> } = { params: Promise<object> }>(
  fn: (request: Request, context: C) => Promise<Response>,
): (request: Request, context: C) => Promise<Response> {
  return handler<C>(async (request: Request, context: C): Promise<Response> => {
    const response = await fn(request, context);
    if (request.method !== 'GET' && request.method !== 'HEAD' && response.ok) revalidatePublicContent();
    return response;
  });
}
