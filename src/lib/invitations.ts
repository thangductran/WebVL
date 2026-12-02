import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import type { Invitation } from "@prisma/client";
import { db } from "./db";
import { qrUrl, removeQrFile } from "./gift-qr";
import { DEFAULT_EFFECTS, getTemplate, parseEffects, parseEventsJson, type InvitationContent, type InvitationView } from "./invitation";
import { photoViewSelect, removePhotoFiles } from "./photos";
import { slugify } from "./slug";
import { isZlTemplate } from "./zl/overrides";
import type { ZlInvitationData } from "./zl/render";

/** Album chứa ảnh riêng của thiệp – category này không có trang công khai */
export const INVITATION_ALBUM_CATEGORY = "invitation";

export const MAX_MUSIC_BYTES = 15 * 1024 * 1024;
export const MUSIC_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
};
export const MUSIC_FILE_RE = /^[0-9a-f-]{36}\.(mp3|m4a|aac|ogg)$/;

export const musicDir = () => path.resolve(process.cwd(), process.env.STORAGE_DIR || "storage", "music");
export const musicPath = (file: string) => path.join(musicDir(), file);
export const musicUrl = (file: string | null) => (file ? `/api/music/${file}` : null);
export const newMusicFileName = (ext: string) => `${randomUUID()}.${ext}`;

export async function uniqueInvitationSlug(groom: string, bride: string, excludeId?: string) {
  const base = slugify(`${groom} ${bride}`);
  let slug = base;
  for (let i = 2; ; i++) {
    const taken = await db.invitation.findFirst({
      where: { slug, NOT: excludeId ? { id: excludeId } : undefined },
      select: { id: true },
    });
    if (!taken) return slug;
    slug = `${base}-${i}`;
  }
}

function readEffects(inv: Invitation) {
  let json: unknown = {};
  try {
    json = JSON.parse(inv.effects);
  } catch {}
  return parseEffects(json, { ...DEFAULT_EFFECTS, particle: inv.particles ? "auto" : "none" });
}

export function toContent(inv: Invitation): InvitationContent {
  return {
    template: isZlTemplate(inv.template) ? inv.template : getTemplate(inv.template).id,
    accent: inv.accent,
    groomName: inv.groomName,
    brideName: inv.brideName,
    groomFamily: inv.groomFamily,
    brideFamily: inv.brideFamily,
    message: inv.message,
    events: parseEventsJson(inv.events),
    rsvpEnabled: inv.rsvpEnabled,
    wishesEnabled: inv.wishesEnabled,
    effects: readEffects(inv),
  };
}

/** Dữ liệu thiệp đổ vào mẫu ZenLove (chữ có liên kết, ảnh album, nhạc, RSVP/lời chúc); phần sửa tay nằm ở templateData */
export async function loadZlInvitationData(inv: Invitation): Promise<ZlInvitationData> {
  const view = await loadInvitationView(inv);
  return {
    slug: inv.slug,
    groomName: inv.groomName,
    brideName: inv.brideName,
    groomFamily: inv.groomFamily,
    brideFamily: inv.brideFamily,
    events: view.events,
    musicUrl: view.musicUrl,
    rsvpEnabled: inv.rsvpEnabled,
    wishesEnabled: inv.wishesEnabled,
    photos: view.photos,
    coverId: view.cover?.id ?? null,
    giftQr: { groom: qrUrl(inv.giftQrGroom), bride: qrUrl(inv.giftQrBride) },
  };
}

export async function loadInvitationView(inv: Invitation): Promise<InvitationView> {
  const album = await db.album.findUnique({
    where: { id: inv.albumId },
    include: { photos: { orderBy: { position: "asc" }, select: photoViewSelect } },
  });
  const photos = album?.photos ?? [];
  const cover = photos.find((p) => p.id === album?.coverPhotoId) ?? photos[0] ?? null;
  return { ...toContent(inv), slug: inv.slug, photos, cover, musicUrl: musicUrl(inv.musicFile) };
}

export async function visibleWishes(invitationId: string) {
  const wishes = await db.wish.findMany({
    where: { invitationId, hidden: false },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, message: true, createdAt: true },
  });
  return wishes.map((w) => ({ ...w, createdAt: w.createdAt.toISOString() }));
}

export async function removeMusicFile(file: string | null) {
  if (file && MUSIC_FILE_RE.test(file)) await rm(musicPath(file), { force: true });
}

export async function ensureMusicDir() {
  await mkdir(musicDir(), { recursive: true });
}

/** Xoá thiệp + album ảnh riêng + file ảnh + file nhạc + ảnh QR mừng cưới */
export async function deleteInvitationCompletely(id: string) {
  const inv = await db.invitation.findUnique({ where: { id } });
  if (!inv) return;
  const photos = await db.photo.findMany({ where: { albumId: inv.albumId }, select: { id: true } });
  await db.$transaction([
    db.invitation.delete({ where: { id } }),
    db.album.deleteMany({ where: { id: inv.albumId } }),
  ]);
  await removePhotoFiles(photos.map((p) => p.id));
  await removeMusicFile(inv.musicFile);
  await removeQrFile(inv.giftQrGroom);
  await removeQrFile(inv.giftQrBride);
}
