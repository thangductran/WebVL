import { writeFile } from "node:fs/promises";
import { getStaffSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ensureMusicDir,
  MAX_MUSIC_BYTES,
  MUSIC_TYPES,
  musicPath,
  musicUrl,
  newMusicFileName,
  removeMusicFile,
} from "@/lib/invitations";

type Params = { params: Promise<{ id: string }> };

/** Upload / thay nhạc nền của thiệp */
export async function POST(req: Request, { params }: Params) {
  if (!(await getStaffSession("create"))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const inv = await db.invitation.findUnique({ where: { id }, select: { musicFile: true } });
  if (!inv) return Response.json({ error: "Không tìm thấy thiệp" }, { status: 404 });

  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return Response.json({ error: "Chưa chọn file nhạc" }, { status: 400 });
  const ext = MUSIC_TYPES[file.type];
  if (!ext) return Response.json({ error: "Chỉ nhận MP3, M4A, AAC, OGG" }, { status: 415 });
  if (file.size > MAX_MUSIC_BYTES) return Response.json({ error: "File nhạc tối đa 15MB" }, { status: 413 });

  await ensureMusicDir();
  const name = newMusicFileName(ext);
  await writeFile(musicPath(name), Buffer.from(await file.arrayBuffer()));
  await db.invitation.update({ where: { id }, data: { musicFile: name } });
  await removeMusicFile(inv.musicFile);
  return Response.json({ url: musicUrl(name) });
}

/** Gỡ nhạc nền */
export async function DELETE(_req: Request, { params }: Params) {
  if (!(await getStaffSession("delete"))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const inv = await db.invitation.findUnique({ where: { id }, select: { musicFile: true } });
  if (!inv) return Response.json({ error: "Không tìm thấy thiệp" }, { status: 404 });
  await db.invitation.update({ where: { id }, data: { musicFile: null } });
  await removeMusicFile(inv.musicFile);
  return Response.json({ ok: true });
}
