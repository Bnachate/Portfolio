import { ok, parseBody, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { createProjectSchema } from '@/server/validation';
import { createProject, listProjects } from '@/server/services/projects';

export const GET = contentHandler(async () => ok(await listProjects()));

export const POST = contentHandler(async (request: Request) => {
  await requireAdmin();
  const input = await parseBody(request, createProjectSchema);
  return ok(await createProject(input), 201);
});
