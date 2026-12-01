import { ok, parseBody, parseId, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { getCurrentUser } from '@/server/auth';
import { saveProjectAiSchema } from '@/server/validation';
import { getProjectAi, saveProjectAi } from '@/server/services/project-ai';

type Context = { params: Promise<{ id: string }> };

// null when the project has no section. A draft is only returned to the admin.
export const GET = contentHandler<Context>(async (_request: Request, { params }: Context) => {
  const id = parseId((await params).id);
  return ok(await getProjectAi(id, { drafts: (await getCurrentUser()) !== null }));
});

// Creates or replaces the section, with its whole list of skills
export const PUT = contentHandler<Context>(async (request: Request, { params }: Context) => {
  await requireAdmin();
  const id = parseId((await params).id);
  const input = await parseBody(request, saveProjectAiSchema);
  return ok(await saveProjectAi(id, input));
});
