"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff, getStaffSession, NO_PERMISSION } from "@/lib/auth";
import { getCategory } from "@/lib/categories";
import { saveCategoryCover } from "@/lib/covers";
import { db } from "@/lib/db";
import { listFacebookAlbums, syncFacebookCategory, type FacebookAlbumInfo, type SyncOptions, type SyncResult } from "@/lib/facebook";
import type { FormState } from "@/lib/form-state";
import { removePhotoFiles } from "@/lib/photos";
import { uniqueAlbumSlug } from "@/lib/slug";

function readAlbumForm(form: FormData) {
  const title = String(form.get("title") ?? "").trim();
  const category = String(form.get("category") ?? "");
  const description = String(form.get("description") ?? "").trim() || null;
  if (!title || title.length > 120) return { error: "Tên album cần 1–120 ký tự." };
  if (!getCategory(category)) return { error: "Hạng mục không hợp lệ." };
  return { title, category, description };
}

export async function createAlbum(_: FormState, form: FormData): Promise<FormState> {
  if (!(await getStaffSession("create"))) return { error: NO_PERMISSION };
  const data = readAlbumForm(form);
  if ("error" in data) return data;

  const album = await db.album.create({
    data: { ...data, slug: await uniqueAlbumSlug(data.category, data.title) },
  });
  redirect(`/admin/albums/${album.id}`);
}

export async function updateAlbum(albumId: string, _: FormState, form: FormData): Promise<FormState> {
  if (!(await getStaffSession("edit"))) return { error: NO_PERMISSION };
  const data = readAlbumForm(form);
  if ("error" in data) return data;

  await db.album.update({
    where: { id: albumId },
    data: { ...data, slug: await uniqueAlbumSlug(data.category, data.title, albumId) },
  });
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteAlbum(albumId: string) {
  await assertStaff("delete");
  const photos = await db.photo.findMany({ where: { albumId }, select: { id: true } });
  await db.album.delete({ where: { id: albumId } });
  await removePhotoFiles(photos.map((p) => p.id));
  redirect("/admin");
}

export async function reorderPhotos(albumId: string, ids: string[]) {
  await assertStaff("edit");
  const photos = await db.photo.findMany({ where: { albumId }, select: { id: true } });
  const existing = new Set(photos.map((p) => p.id));
  if (!Array.isArray(ids) || ids.length !== existing.size || !ids.every((id) => existing.has(id))) {
    throw new Error("Danh sách ảnh không khớp với album.");
  }
  await db.$transaction(ids.map((id, position) => db.photo.update({ where: { id }, data: { position } })));
}

/** Thứ tự album trong một hạng mục (kéo thả ở /admin): ids = toàn bộ album của hạng mục, album đầu = nổi bật */
export async function reorderAlbums(category: string, ids: string[]) {
  await assertStaff("edit");
  const albums = await db.album.findMany({ where: { category }, select: { id: true } });
  const existing = new Set(albums.map((a) => a.id));
  if (!Array.isArray(ids) || ids.length !== existing.size || new Set(ids).size !== ids.length || !ids.every((id) => existing.has(id))) {
    throw new Error("Danh sách album không khớp với hạng mục.");
  }
  await db.$transaction(ids.map((id, i) => db.album.update({ where: { id }, data: { position: i + 1 } })));
  revalidatePath("/admin");
  revalidatePath("/", "layout");
}

export async function deletePhoto(photoId: string) {
  await assertStaff("delete");
  const photo = await db.photo.findUnique({ where: { id: photoId }, select: { albumId: true } });
  if (!photo) return;
  await db.$transaction([
    db.photo.delete({ where: { id: photoId } }),
    db.album.updateMany({ where: { id: photo.albumId, coverPhotoId: photoId }, data: { coverPhotoId: null } }),
  ]);
  await removePhotoFiles([photoId]);
}

export async function setCover(albumId: string, photoId: string) {
  await assertStaff("edit");
  const photo = await db.photo.findFirst({ where: { id: photoId, albumId }, select: { id: true } });
  if (!photo) throw new Error("Ảnh không thuộc album.");
  await db.album.update({ where: { id: albumId }, data: { coverPhotoId: photoId } });
}

/** Đặt ảnh làm ảnh bìa trang chủ cho hạng mục chứa album của ảnh đó */
export async function setHomeCover(photoId: string) {
  await assertStaff("edit");
  const photo = await db.photo.findUnique({ where: { id: photoId }, select: { id: true, album: { select: { category: true } } } });
  if (!photo || !getCategory(photo.album.category)) throw new Error("Ảnh không thuộc hạng mục nào.");
  await saveCategoryCover(photo.album.category, photo.id);
  revalidatePath("/");
  revalidatePath(`/${photo.album.category}`);
  revalidatePath("/admin");
}

/** Bỏ ảnh bìa đã chọn – trang chủ dùng lại ảnh mặc định */
export async function resetHomeCover(slug: string) {
  await assertStaff("edit");
  if (!getCategory(slug)) return;
  await saveCategoryCover(slug, null);
  revalidatePath("/");
  revalidatePath(`/${slug}`);
  revalidatePath("/admin");
}

export async function listFacebookAlbumsAction(
  slug: string,
): Promise<{ ok: true; albums: FacebookAlbumInfo[] } | { ok: false; error: string }> {
  await assertStaff("create");
  const category = getCategory(slug);
  if (!category) return { ok: false, error: "Hạng mục không hợp lệ." };
  try {
    return { ok: true, albums: await listFacebookAlbums(category) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Không lấy được danh sách album." };
  }
}

export async function syncFacebook(
  slug: string,
  options: SyncOptions = {},
): Promise<{ ok: true; result: SyncResult } | { ok: false; error: string }> {
  await assertStaff("create");
  const category = getCategory(slug);
  if (!category) return { ok: false, error: "Hạng mục không hợp lệ." };
  try {
    const result = await syncFacebookCategory(category, {
      albumIds: options.albumIds?.filter((id) => /^\d+$/.test(id)),
      limitPerAlbum: options.limitPerAlbum ? Math.min(Math.max(Math.floor(options.limitPerAlbum), 1), 1000) : undefined,
    });
    revalidatePath("/admin");
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Đồng bộ thất bại." };
  }
}
