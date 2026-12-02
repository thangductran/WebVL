import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanGuestName, GUEST_PARAM } from "@/lib/invitation";
import { loadZlInvitationData } from "@/lib/invitations";
import { parseOverridesJson, zlTemplateId } from "@/lib/zl/overrides";
import { htmlResponse, renderZlCard } from "@/lib/zl/render";

type Params = { params: Promise<{ slug: string }> };

/** Thiệp dùng mẫu ZenLove – tài liệu HTML riêng, /thiep/<slug> nhúng bằng iframe. ?editor=1 (admin) = bấm sửa trên thiệp. */
export async function GET(req: Request, { params }: Params) {
  const { slug } = await params;
  const [inv, admin] = await Promise.all([db.invitation.findUnique({ where: { slug } }), getAdminSession()]);
  const templateId = inv && zlTemplateId(inv.template);
  if (!inv || !templateId || (!inv.published && !admin)) return new Response("Not found", { status: 404 });

  const query = new URL(req.url).searchParams;
  const editor = Boolean(admin) && query.get("editor") === "1";
  const html = await renderZlCard({
    templateId,
    overrides: parseOverridesJson(inv.templateData),
    invitation: await loadZlInvitationData(inv),
    guest: editor ? undefined : cleanGuestName(query.get(GUEST_PARAM)) || undefined,
    editor,
  });
  if (!html) return new Response("Mẫu thiệp chưa được nhập trên máy chủ (scripts/zl-import.mjs).", { status: 503 });
  return htmlResponse(html);
}
