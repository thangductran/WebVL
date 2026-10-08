import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { MUSIC_FILE_RE, musicPath } from "@/lib/invitations";

type Params = { params: Promise<{ file: string }> };

const CONTENT_TYPES: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg" };

/** Phát nhạc nền thiệp. Hỗ trợ Range – Safari trên iPhone bắt buộc có để phát audio. */
export async function GET(req: Request, { params }: Params) {
  const { file } = await params;
  if (!MUSIC_FILE_RE.test(file)) return new Response("Not found", { status: 404 });

  let size: number;
  try {
    size = (await stat(musicPath(file))).size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": CONTENT_TYPES[file.split(".").pop()!] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    // Tên file là UUID mới mỗi lần upload → cache lâu dài an toàn
    "Cache-Control": "public, max-age=31536000, immutable",
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(createReadStream(musicPath(file), { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }

  const stream = Readable.toWeb(createReadStream(musicPath(file))) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
