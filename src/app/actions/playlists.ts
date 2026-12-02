"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import type { PhotoView } from "@/lib/photo-urls";
import { photoViewSelect } from "@/lib/photos";
import { hasPlaylists, loadPlaylists, PLAYLIST_DESCRIPTION_MAX, PLAYLIST_NAME_MAX, savePlaylists, type Playlist } from "@/lib/playlists";
import { uniqueAlbumSlug } from "@/lib/slug";
import { slugify } from "@/lib/slugify";

function readName(name: unknown) {
  const value = typeof name === "string" ? name.trim() : "";
  if (!value || value.length > PLAYLIST_NAME_MAX) throw new Error(`Tên danh sách cần 1–${PLAYLIST_NAME_MAX} ký tự.`);
  return value;
}

function assertCategory(category: string) {
  if (!hasPlaylists(category)) throw new Error("Hạng mục này không có danh sách phát.");
}

async function persist(category: string, playlists: Playlist[]) {
  await savePlaylists(category, playlists);
  revalidatePath(`/${category}`);
  revalidatePath("/admin");
  return playlists;
}

/** id trên URL (?ds=) từ tên, không trùng trong hạng mục */
function uniqueId(name: string, taken: Playlist[]) {
  const base = slugify(name) || "danh-sach";
  let id = base;
  for (let i = 2; taken.some((p) => p.id === id); i++) id = `${base}-${i}`;
  return id;
}

export async function createPlaylist(category: string, name: string): Promise<Playlist[]> {
  await assertStaff("create");
  assertCategory(category);
  const value = readName(name);
  const playlists = await loadPlaylists(category);
  return persist(category, [...playlists, { id: uniqueId(value, playlists), name: value, description: "", albumIds: [], coverPhotoId: null }]);
}

/**
 * Đổi tên / mô tả / ảnh bìa (null = theo album đầu tiên) / thêm-bỏ album.
 * Album gửi dạng thêm/bỏ từng cái (không gửi cả danh sách) → tab admin cũ không ghi đè thay đổi làm ở trang khác.
 */
export async function updatePlaylist(
  category: string,
  id: string,
  patch: { name?: string; description?: string; addAlbumIds?: string[]; removeAlbumIds?: string[]; coverPhotoId?: string | null },
): Promise<Playlist[]> {
  await assertStaff("edit");
  assertCategory(category);
  const playlists = await loadPlaylists(category);
  const current = playlists.find((p) => p.id === id);
  if (!current) throw new Error("Không tìm thấy danh sách.");
  const next = { ...current };

  if (patch.name !== undefined) next.name = readName(patch.name);
  if (patch.description !== undefined) {
    const description = typeof patch.description === "string" ? patch.description.trim() : "";
    if (description.length > PLAYLIST_DESCRIPTION_MAX) throw new Error(`Mô tả tối đa ${PLAYLIST_DESCRIPTION_MAX} ký tự.`);
    next.description = description;
  }
  if (patch.addAlbumIds !== undefined || patch.removeAlbumIds !== undefined) {
    const add = patch.addAlbumIds ?? [];
    const remove = new Set(patch.removeAlbumIds ?? []);
    if (!Array.isArray(add) || !Array.isArray(patch.removeAlbumIds ?? [])) throw new Error("Danh sách album không hợp lệ.");
    const fresh = add.filter((id) => !next.albumIds.includes(id));
    if (fresh.length && (await db.album.count({ where: { category, id: { in: fresh } } })) !== new Set(fresh).size) {
      throw new Error("Có album không thuộc hạng mục.");
    }
    next.albumIds = [...new Set([...next.albumIds.filter((id) => !remove.has(id)), ...fresh])];
  }
  if (patch.coverPhotoId !== undefined) next.coverPhotoId = patch.coverPhotoId;
  // Ảnh bìa phải thuộc một album trong danh sách (bỏ album chứa ảnh bìa → quay về ảnh mặc định)
  if (next.coverPhotoId) {
    const ok = await db.photo.count({ where: { id: next.coverPhotoId, albumId: { in: next.albumIds } } });
    if (!ok) {
      if (patch.coverPhotoId) throw new Error("Ảnh bìa phải thuộc một album trong danh sách.");
      next.coverPhotoId = null;
    }
  }
  return persist(category, playlists.map((p) => (p.id === id ? next : p)));
}

export async function deletePlaylist(category: string, id: string): Promise<Playlist[]> {
  await assertStaff("delete");
  assertCategory(category);
  const playlists = await loadPlaylists(category);
  return persist(category, playlists.filter((p) => p.id !== id));
}

/** ids = toàn bộ danh sách của hạng mục theo thứ tự mới */
export async function reorderPlaylists(category: string, ids: string[]): Promise<Playlist[]> {
  await assertStaff("edit");
  assertCategory(category);
  const playlists = await loadPlaylists(category);
  if (!Array.isArray(ids) || ids.length !== playlists.length || !ids.every((id) => playlists.some((p) => p.id === id))) {
    throw new Error("Danh sách không khớp – tải lại trang.");
  }
  return persist(category, ids.map((id) => playlists.find((p) => p.id === id)!));
}

/** Tạo album mới của hạng mục và đưa ngay vào danh sách → trả id để mở trang tải ảnh */
export async function createAlbumInPlaylist(category: string, playlistId: string, title: string): Promise<{ albumId: string }> {
  await assertStaff("create");
  assertCategory(category);
  const value = typeof title === "string" ? title.trim() : "";
  if (!value || value.length > 120) throw new Error("Tên album cần 1–120 ký tự.");
  const playlists = await loadPlaylists(category);
  if (!playlists.some((p) => p.id === playlistId)) throw new Error("Không tìm thấy danh sách.");
  const album = await db.album.create({ data: { title: value, category, slug: await uniqueAlbumSlug(category, value) }, select: { id: true } });
  await persist(category, playlists.map((p) => (p.id === playlistId ? { ...p, albumIds: [...p.albumIds, album.id] } : p)));
  return { albumId: album.id };
}

/** Trang album: thêm album vào (on) / bỏ khỏi một danh sách – từng thao tác, áp lên dữ liệu mới nhất */
export async function setAlbumInPlaylist(albumId: string, playlistId: string, on: boolean): Promise<Playlist[]> {
  await assertStaff("edit");
  const album = await db.album.findUnique({ where: { id: albumId }, select: { category: true } });
  if (!album) throw new Error("Không tìm thấy album.");
  assertCategory(album.category);
  const playlists = await loadPlaylists(album.category);
  if (!playlists.some((p) => p.id === playlistId)) throw new Error("Không tìm thấy danh sách – tải lại trang.");
  return persist(
    album.category,
    playlists.map((p) => {
      if (p.id !== playlistId || p.albumIds.includes(albumId) === on) return p;
      return { ...p, albumIds: on ? [...p.albumIds, albumId] : p.albumIds.filter((id) => id !== albumId) };
    }),
  );
}

/** Ảnh của một album trong hạng mục – để chọn ảnh bìa danh sách */
export async function listPlaylistPhotos(category: string, albumId: string): Promise<PhotoView[]> {
  await assertStaff("edit");
  assertCategory(category);
  return db.photo.findMany({ where: { albumId, album: { category } }, orderBy: { position: "asc" }, select: photoViewSelect });
}
