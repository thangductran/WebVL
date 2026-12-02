import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { CATEGORIES, type Category, type CoverSource } from "./categories";
import { db } from "./db";
import { photoViewSelect } from "./photos";

/** Ảnh bìa admin chọn cho hạng mục lưu trong bảng Setting: khoá "cover.<slug>" → id ảnh */
const coverKey = (slug: string) => `cover.${slug}`;

/** Ảnh nền mặc định của hạng mục có tồn tại trong public/ hay chưa. */
export function hasCoverFile(category: Category) {
  return existsSync(path.join(process.cwd(), "public", category.cover));
}

/** Ảnh bìa của mọi hạng mục: ảnh đã chọn từ album (nếu ảnh còn tồn tại) → ảnh mặc định → không có. */
export async function getCategoryCovers(): Promise<Record<string, CoverSource | null>> {
  const settings = await db.setting.findMany({ where: { key: { in: CATEGORIES.map((c) => coverKey(c.slug)) } } });
  const photos = await db.photo.findMany({ where: { id: { in: settings.map((s) => s.value) } }, select: photoViewSelect });
  return Object.fromEntries(
    CATEGORIES.map((c) => {
      const id = settings.find((s) => s.key === coverKey(c.slug))?.value;
      const photo = photos.find((p) => p.id === id);
      return [c.slug, photo ? { photo } : hasCoverFile(c) ? { src: c.cover } : null];
    }),
  );
}

/** Id ảnh bìa đang chọn cho từng hạng mục (để đánh dấu trong trình quản lý album) */
export async function getChosenCoverIds(): Promise<Record<string, string | null>> {
  const settings = await db.setting.findMany({ where: { key: { in: CATEGORIES.map((c) => coverKey(c.slug)) } } });
  return Object.fromEntries(CATEGORIES.map((c) => [c.slug, settings.find((s) => s.key === coverKey(c.slug))?.value ?? null]));
}

/** null = quay về ảnh mặc định */
export async function saveCategoryCover(slug: string, photoId: string | null) {
  const key = coverKey(slug);
  if (photoId) await db.setting.upsert({ where: { key }, create: { key, value: photoId }, update: { value: photoId } });
  else await db.setting.deleteMany({ where: { key } });
}
