import { readFile } from "node:fs/promises";
import { QR_FILE_RE, qrPath } from "@/lib/gift-qr";

type Params = { params: Promise<{ file: string }> };

/** Ảnh mã QR mừng cưới của thiệp. Tên file là UUID mới mỗi lần tải lên → cache lâu dài an toàn */
export async function GET(_req: Request, { params }: Params) {
  const { file } = await params;
  if (!QR_FILE_RE.test(file)) return new Response("Not found", { status: 404 });
  try {
    const body = new Uint8Array(await readFile(qrPath(file)));
    return new Response(body, {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
