import "server-only";

/** Form RSVP/lời chúc chỉ vài trăm byte; giới hạn để request công khai không đẩy cả body lớn vào bộ nhớ */
const MAX_JSON_BYTES = 16_384;

/** Đọc JSON object nhỏ từ form công khai của thiệp. Quá giới hạn, sai JSON hoặc không phải object → null */
export async function readSmallJson(req: Request, maxBytes = MAX_JSON_BYTES): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
