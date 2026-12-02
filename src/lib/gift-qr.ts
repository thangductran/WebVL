import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/** Ảnh mã QR ngân hàng (mừng cưới) của thiệp – lưu riêng, không vào album ảnh (không hiện ở khối chuyển ảnh) */
export const GIFT_SIDES = ["groom", "bride"] as const;
export type GiftSide = (typeof GIFT_SIDES)[number];
export const isGiftSide = (v: unknown): v is GiftSide => v === "groom" || v === "bride";

export const MAX_QR_BYTES = 8 * 1024 * 1024;
export const QR_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif", "image/avif"]);
export const QR_FILE_RE = /^[0-9a-f-]{36}\.png$/;

export const qrDir = () => path.resolve(process.cwd(), process.env.STORAGE_DIR || "storage", "qr");
export const qrPath = (file: string) => path.join(qrDir(), file);
export const qrUrl = (file: string | null | undefined) => (file && QR_FILE_RE.test(file) ? `/api/qr/${file}` : null);

/** Chuẩn hoá ảnh QR: xoay theo EXIF, tối đa 1000px, PNG (không nén mất nét – điện thoại vẫn quét được) */
export async function saveQrImage(input: Buffer) {
  await mkdir(qrDir(), { recursive: true });
  const file = `${randomUUID()}.png`;
  const png = await sharp(input).rotate().resize(1000, 1000, { fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(qrPath(file), png);
  return file;
}

export async function removeQrFile(file: string | null | undefined) {
  if (file && QR_FILE_RE.test(file)) await rm(qrPath(file), { force: true });
}
