import { handler, ok, parseBody, requireAdmin } from '@/server/http';
import { saveHeroSchema } from '@/server/validation';
import { getCurrentUser } from '@/server/auth';
import { getEditableHero, getPublicHero, saveHero } from '@/server/services/hero';

// The contact email (and the version used by the edit form) is only returned to the admin
export const GET = handler(async () => ok((await getCurrentUser()) ? await getEditableHero() : await getPublicHero()));

export const PUT = handler(async (request: Request) => {
  await requireAdmin();
  const input = await parseBody(request, saveHeroSchema);
  return ok(await saveHero(input));
});
