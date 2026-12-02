import { getAdminSession } from "@/lib/auth";
import { htmlResponse, renderZlCard } from "@/lib/zl/render";

type Params = { params: Promise<{ id: string }> };

/** Mẫu ZenLove gốc (chữ/ảnh mẫu) để admin xem trước khi chọn */
export async function GET(_req: Request, { params }: Params) {
  if (!(await getAdminSession())) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const html = await renderZlCard({ templateId: id });
  return html ? htmlResponse(html) : new Response("Not found", { status: 404 });
}
