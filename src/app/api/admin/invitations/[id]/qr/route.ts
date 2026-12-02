import { getStaffSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { isGiftSide, MAX_QR_BYTES, QR_TYPES, qrUrl, removeQrFile, saveQrImage } from "@/lib/gift-qr";

type Params = { params: Promise<{ id: string }> };

const column = { groom: "giftQrGroom", bride: "giftQrBride" } as const;

/** Tải ảnh QR ngân hàng nhà trai / nhà gái: form "file" + "side" (groom | bride) */
export async function POST(req: Request, { params }: Params) {
  if (!(await getStaffSession("edit"))) return Response.json({ error: "Không đủ quyền" }, { status: 403 });
  const { id } = await params;
  const form = await req.formData();
  const side = form.get("side");
  const file = form.get("file");
  if (!isGiftSide(side)) return Response.json({ error: "Chọn nhà trai hoặc nhà gái" }, { status: 400 });
  if (!(file instanceof File)) return Response.json({ error: "Chưa chọn ảnh QR" }, { status: 400 });
  if (!QR_TYPES.has(file.type)) return Response.json({ error: "Chỉ nhận ảnh PNG, JPG, WEBP, HEIC" }, { status: 415 });
  if (file.size > MAX_QR_BYTES) return Response.json({ error: "Ảnh QR tối đa 8MB" }, { status: 413 });

  const inv = await db.invitation.findUnique({ where: { id }, select: { giftQrGroom: true, giftQrBride: true } });
  if (!inv) return Response.json({ error: "Không tìm thấy thiệp" }, { status: 404 });
  let name: string;
  try {
    name = await saveQrImage(Buffer.from(await file.arrayBuffer()));
  } catch {
    return Response.json({ error: "Không đọc được ảnh" }, { status: 422 });
  }
  await db.invitation.update({ where: { id }, data: { [column[side]]: name } });
  await removeQrFile(inv[column[side]]);
  return Response.json({ url: qrUrl(name) });
}

/** Gỡ ảnh QR: ?side=groom|bride */
export async function DELETE(req: Request, { params }: Params) {
  if (!(await getStaffSession("delete"))) return Response.json({ error: "Không đủ quyền" }, { status: 403 });
  const { id } = await params;
  const side = new URL(req.url).searchParams.get("side");
  if (!isGiftSide(side)) return Response.json({ error: "Chọn nhà trai hoặc nhà gái" }, { status: 400 });
  const inv = await db.invitation.findUnique({ where: { id }, select: { giftQrGroom: true, giftQrBride: true } });
  if (!inv) return Response.json({ error: "Không tìm thấy thiệp" }, { status: 404 });
  await db.invitation.update({ where: { id }, data: { [column[side]]: null } });
  await removeQrFile(inv[column[side]]);
  return Response.json({ ok: true });
}
