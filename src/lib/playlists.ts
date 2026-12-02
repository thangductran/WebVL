import "server-only";
import type { AlbumSummary } from "./albums";
import { db } from "./db";
import type { PhotoView } from "./photo-urls";
import { photoViewSelect } from "./photos";

/** Hạng mục có "danh sách phát" (nhóm album, lọc lưới album trên trang hạng mục) */
export const PLAYLIST_CATEGORIES: readonly string[] = ["concept"];
export const hasPlaylists = (category: string) => PLAYLIST_CATEGORIES.includes(category);

export const PLAYLIST_NAME_MAX = 60;
export const PLAYLIST_DESCRIPTION_MAX = 300;

/** Lưu trong bảng Setting – khoá "playlists.<hạng mục>" → JSON, thứ tự mảng = thứ tự hiện */
export type Playlist = {
  /** Dùng trên URL: /concept?ds=<id> */
  id: string;
  name: string;
  /** Dòng chữ nhỏ dưới tên trên thẻ danh sách (admin nhập, có thể trống) */
  description: string;
  albumIds: string[];
  /** Ảnh bìa admin chọn; null = ảnh bìa của album đầu tiên trong danh sách */
  coverPhotoId: string | null;
};

const settingKey = (category: string) => `playlists.${category}`;

function parse(value: string | undefined): Playlist[] {
  if (!value) return [];
  try {
    const raw: unknown = JSON.parse(value);
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((p) =>
      p && typeof p.id === "string" && typeof p.name === "string" && Array.isArray(p.albumIds)
        ? [{ id: p.id, name: p.name, description: typeof p.description === "string" ? p.description : "", albumIds: p.albumIds.filter((x: unknown) => typeof x === "string"), coverPhotoId: typeof p.coverPhotoId === "string" ? p.coverPhotoId : null }]
        : [],
    );
  } catch {
    return [];
  }
}

export async function loadPlaylists(category: string): Promise<Playlist[]> {
  if (!hasPlaylists(category)) return [];
  const row = await db.setting.findUnique({ where: { key: settingKey(category) } });
  return parse(row?.value);
}

export async function savePlaylists(category: string, playlists: Playlist[]) {
  const key = settingKey(category);
  const value = JSON.stringify(playlists);
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export type PlaylistView = { id: string; name: string; description: string; albumIds: string[]; cover: PhotoView | null };

/**
 * Danh sách phát hiện công khai: chỉ album còn tồn tại và có ảnh (theo thứ tự album của hạng mục),
 * bỏ danh sách rỗng. Ảnh bìa: ảnh admin chọn (nếu còn) → ảnh bìa album đầu tiên.
 */
export async function playlistViews(category: string, albums: AlbumSummary[]): Promise<PlaylistView[]> {
  const playlists = await loadPlaylists(category);
  if (!playlists.length) return [];
  const chosenIds = playlists.map((p) => p.coverPhotoId).filter((id): id is string => Boolean(id));
  const chosen = new Map((await db.photo.findMany({ where: { id: { in: chosenIds } }, select: photoViewSelect })).map((p) => [p.id, p]));
  return playlists.flatMap((p) => {
    const members = new Set(p.albumIds);
    const own = albums.filter((a) => members.has(a.id));
    if (!own.length) return [];
    const cover = (p.coverPhotoId && chosen.get(p.coverPhotoId)) || own[0].cover;
    return [{ id: p.id, name: p.name, description: p.description, albumIds: own.map((a) => a.id), cover }];
  });
}
