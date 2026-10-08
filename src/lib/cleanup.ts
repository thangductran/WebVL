import "server-only";
import { stat } from "node:fs/promises";
import { db } from "./db";
import { parseEventsJson } from "./invitation";
import { musicPath } from "./invitations";
import { photoFilesBytes } from "./photos";

/** Số tháng admin được chọn; thiệp đã qua ngày cưới lâu hơn mốc này được gợi ý dọn */
export const RETENTION_CHOICES = [1, 2, 3, 6, 12] as const;
export const DEFAULT_RETENTION_MONTHS = 3;

const KEY_MONTHS = "cleanup.retentionMonths";
/** Kỳ (YYYY-MM) admin đã bấm "Nhắc lại tháng sau" */
const KEY_DISMISSED = "cleanup.dismissedPeriod";

export type StaleInvitation = {
  id: string;
  slug: string;
  groomName: string;
  brideName: string;
  createdAt: Date;
  published: boolean;
  lastEventDate: string | null;
  photoCount: number;
  rsvpCount: number;
  wishCount: number;
  bytes: number;
};

/** Kỳ nhắc hiện tại theo giờ Việt Nam, dạng YYYY-MM */
export function currentPeriod(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit" }).format(now);
}

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD (cùng dạng với ngày sự kiện trong thiệp) */
function vnDate(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Mốc YYYY-MM-DD: ngày cưới trước mốc này là đã qua quá N tháng */
export function retentionCutoff(months: number, now = new Date()) {
  const d = new Date(now);
  d.setMonth(d.getMonth() - months);
  return vnDate(d);
}

export async function getCleanupSettings() {
  const rows = await db.setting.findMany({ where: { key: { in: [KEY_MONTHS, KEY_DISMISSED] } } });
  const value = (key: string) => rows.find((r) => r.key === key)?.value;
  const months = Number(value(KEY_MONTHS));
  return {
    months: (RETENTION_CHOICES as readonly number[]).includes(months) ? months : DEFAULT_RETENTION_MONTHS,
    dismissedPeriod: value(KEY_DISMISSED) ?? null,
  };
}

async function setSetting(key: string, value: string) {
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export const saveRetentionMonths = (months: number) => setSetting(KEY_MONTHS, String(months));
export const dismissUntilNextPeriod = () => setSetting(KEY_DISMISSED, currentPeriod());

/** Ngày cưới = ngày của sự kiện cuối cùng; thiệp chưa nhập ngày thì lấy ngày tạo */
function weddingDate(inv: { events: string; createdAt: Date }) {
  const dates = parseEventsJson(inv.events)
    .map((e) => e.date)
    .filter(Boolean) // parseEventsJson đã chuẩn hoá ngày về YYYY-MM-DD
    .sort();
  return { date: dates.at(-1) ?? vnDate(inv.createdAt), fromEvents: dates.length > 0 };
}

/** Thiệp đã qua ngày cưới quá N tháng (cưới lâu nhất lên trước), kèm dung lượng ảnh + nhạc đang chiếm */
export async function listStaleInvitations(months: number): Promise<StaleInvitation[]> {
  const cutoff = retentionCutoff(months);
  const rows = (
    await db.invitation.findMany({ include: { _count: { select: { rsvps: true, wishes: true } } } })
  )
    .map((inv) => ({ inv, wedding: weddingDate(inv) }))
    .filter(({ wedding }) => wedding.date < cutoff)
    .sort((a, b) => a.wedding.date.localeCompare(b.wedding.date));
  const photos = await db.photo.findMany({
    where: { albumId: { in: rows.map(({ inv }) => inv.albumId) } },
    select: { id: true, albumId: true },
  });

  return Promise.all(
    rows.map(async ({ inv, wedding }) => {
      const ids = photos.filter((p) => p.albumId === inv.albumId).map((p) => p.id);
      const music = inv.musicFile ? ((await stat(musicPath(inv.musicFile)).catch(() => null))?.size ?? 0) : 0;
      return {
        id: inv.id,
        slug: inv.slug,
        groomName: inv.groomName,
        brideName: inv.brideName,
        createdAt: inv.createdAt,
        published: inv.published,
        lastEventDate: wedding.fromEvents ? wedding.date : null,
        photoCount: ids.length,
        rsvpCount: inv._count.rsvps,
        wishCount: inv._count.wishes,
        bytes: (await photoFilesBytes(ids)) + music,
      };
    }),
  );
}

/** Thông báo dọn dẹp của kỳ này; null khi không có gì để dọn hoặc admin đã hoãn tới tháng sau */
export async function cleanupNotice() {
  const { months, dismissedPeriod } = await getCleanupSettings();
  if (dismissedPeriod === currentPeriod()) return null;
  const stale = await listStaleInvitations(months);
  if (stale.length === 0) return null;
  return { months, count: stale.length, bytes: stale.reduce((s, i) => s + i.bytes, 0) };
}
