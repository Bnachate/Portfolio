import { ok, parseBody, requireAdmin } from '@/server/http';
import { contentHandler } from '@/server/cache';
import { tagSchema } from '@/server/validation';
import { createTag, listTags, listTagsWithUsage } from '@/server/services/tags';

// `?usage=1` adds how many experiences and projects use each tag (public, like the content itself)
export const GET = contentHandler(async (request: Request) => {
  const withUsage = new URL(request.url).searchParams.get('usage') === '1';
  return ok(withUsage ? await listTagsWithUsage() : await listTags());
});

export const POST = contentHandler(async (request: Request) => {
  await requireAdmin();
  const { name, domainId } = await parseBody(request, tagSchema);
  return ok(await createTag(name, domainId), 201);
});
