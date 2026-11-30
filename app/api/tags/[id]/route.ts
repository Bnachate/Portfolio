import { ok, parseBody, parseId, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { updateTagSchema } from '@/server/validation';
import { deleteTag, updateTag } from '@/server/services/tags';

type Context = { params: Promise<{ id: string }> };

// Rename and / or change the domain
export const PATCH = contentHandler<Context>(async (request: Request, { params }: Context) => {
  await requireAdmin();
  const id = parseId((await params).id);
  const changes = await parseBody(request, updateTagSchema);
  return ok(await updateTag(id, changes));
});

// Also removes the tag from every experience and project using it (ON DELETE CASCADE)
export const DELETE = contentHandler<Context>(async (_request: Request, { params }: Context) => {
  await requireAdmin();
  await deleteTag(parseId((await params).id));
  return ok(null);
});
