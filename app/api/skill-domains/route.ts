import { ok, parseBody, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { skillDomainSchema } from '@/server/validation';
import { createSkillDomain, listSkillDomains } from '@/server/services/skill-domains';

// Public: the domains title the sections of the "Compétences" page
export const GET = contentHandler(async () => ok(await listSkillDomains()));

export const POST = contentHandler(async (request: Request) => {
  await requireAdmin();
  const { name } = await parseBody(request, skillDomainSchema);
  return ok(await createSkillDomain(name), 201);
});
