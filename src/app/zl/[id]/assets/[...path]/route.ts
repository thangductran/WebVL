import { open, readFile } from "node:fs/promises";
import path from "node:path";
import { zlAssetFile } from "@/lib/zl/store";

type Params = { params: Promise<{ id: string; path: string[] }> };

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

async function readRange(file: string, start: number, end: number) {
  const handle = await open(file, "r");
  try {
    const buffer = new Uint8Array(end - start + 1);
    await handle.read(buffer, 0, buffer.length, start);
    return buffer;
  } finally {
    await handle.close();
  }
}

/**
 * Ảnh/font/CSS/nhạc của mẫu ZenLove. Tên file có hash nội dung → cache lâu. Hỗ trợ Range cho nhạc trên Safari.
 * File lớn nhất vài MB → đọc cả file thay vì stream.
 */
export async function GET(req: Request, { params }: Params) {
  const { id, path: segments } = await params;
  // Tên file asset chỉ gồm chữ/số/._- (scripts/zl-import.mjs) → không cần giải mã %xx
  const asset = await zlAssetFile(id, segments);
  const type = asset && CONTENT_TYPES[path.extname(asset.file).toLowerCase()];
  if (!asset || !type) return new Response("Not found", { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=2592000",
    "X-Content-Type-Options": "nosniff",
    // SVG mở trực tiếp không được chạy script
    ...(type === "image/svg+xml" ? { "Content-Security-Policy": "script-src 'none'" } : {}),
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, asset.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), asset.size - 1) : asset.size - 1;
    if (start >= asset.size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${asset.size}` } });
    }
    return new Response(await readRange(asset.file, start, end), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${asset.size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(new Uint8Array(await readFile(asset.file)), { headers: { ...headers, "Content-Length": String(asset.size) } });
}
