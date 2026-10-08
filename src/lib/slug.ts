import "server-only";
import { db } from "./db";
import { slugify } from "./slugify";

export { slugify };

export async function uniqueAlbumSlug(category: string, title: string, excludeId?: string) {
  const base = slugify(title);
  let slug = base;
  for (let i = 2; ; i++) {
    const taken = await db.album.findFirst({
      where: { category, slug, NOT: excludeId ? { id: excludeId } : undefined },
      select: { id: true },
    });
    if (!taken) return slug;
    slug = `${base}-${i}`;
  }
}
