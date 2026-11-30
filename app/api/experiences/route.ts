import { ok, parseBody, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { createExperienceSchema } from '@/server/validation';
import { createExperience, listExperiences } from '@/server/services/experiences';

export const GET = contentHandler(async () => ok(await listExperiences()));

export const POST = contentHandler(async (request: Request) => {
  await requireAdmin();
  const input = await parseBody(request, createExperienceSchema);
  return ok(await createExperience(input), 201);
});
