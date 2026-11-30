import { ok, parseBody, parseId, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { updateCompanySchema } from '@/server/validation';
import { deleteCompany, updateCompany } from '@/server/services/companies';

type Context = { params: Promise<{ id: string }> };

export const PATCH = contentHandler<Context>(async (request: Request, { params }: Context) => {
  await requireAdmin();
  const id = parseId((await params).id);
  const changes = await parseBody(request, updateCompanySchema);
  return ok(await updateCompany(id, changes));
});

// 409 while a position points to the company
export const DELETE = contentHandler<Context>(async (_request: Request, { params }: Context) => {
  await requireAdmin();
  await deleteCompany(parseId((await params).id));
  return ok(null);
});
