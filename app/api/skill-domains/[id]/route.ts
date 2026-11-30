import { ok, parseBody, parseId, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { skillDomainSchema } from '@/server/validation';
import { deleteSkillDomain, renameSkillDomain } from '@/server/services/skill-domains';

type Context = { params: Promise<{ id: string }> };

export const PATCH = contentHandler<Context>(async (request: Request, { params }: Context) => {
  await requireAdmin();
  const id = parseId((await params).id);
  const { name } = await parseBody(request, skillDomainSchema);
  return ok(await renameSkillDomain(id, name));
});

// Its tags are kept and move to "Autres" (ON DELETE SET NULL)
export const DELETE = contentHandler<Context>(async (_request: Request, { params }: Context) => {
  await requireAdmin();
  await deleteSkillDomain(parseId((await params).id));
  return ok(null);
});
