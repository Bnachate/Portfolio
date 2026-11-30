import { ok, parseBody, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { saveHeroSchema } from '@/server/validation';
import { getCurrentUser } from '@/server/auth';
import { getEditableHero, getPublicHero, saveHero } from '@/server/services/hero';

// The contact email (and the version used by the edit form) is only returned to the admin
export const GET = contentHandler(async () => ok((await getCurrentUser()) ? await getEditableHero() : await getPublicHero()));

export const PUT = contentHandler(async (request: Request) => {
  await requireAdmin();
  const input = await parseBody(request, saveHeroSchema);
  return ok(await saveHero(input));
});
