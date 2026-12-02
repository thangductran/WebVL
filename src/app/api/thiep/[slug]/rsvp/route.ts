import { submitRsvp } from "@/app/actions/invitation";
import { readSmallJson } from "@/lib/zl/request";

type Params = { params: Promise<{ slug: string }> };

const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** Form xác nhận tham dự trong thiệp mẫu ZenLove (public/zl/runtime.js gửi JSON) → cùng xử lý với thiệp thường */
export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const body = await readSmallJson(req);
  if (!body) return Response.json({ detail: "Dữ liệu không hợp lệ." }, { status: 400 });

  // runtime chuẩn hoá: attendance = yes | no | maybe; "maybe" ghi chú lại vì bảng Rsvp chỉ có có/không
  const attendance = text(body.attendance);
  const form = new FormData();
  form.set("website", text(body.website));
  form.set("name", text(body.name));
  form.set("phone", text(body.phone));
  form.set("attending", attendance === "yes" ? "yes" : "no");
  form.set("guests", text(body.guestCount) || "1");
  form.set("side", text(body.side));
  form.set("note", [attendance === "maybe" ? "Chưa chắc chắn" : "", text(body.message)].filter(Boolean).join(" · "));

  const result = await submitRsvp(slug, null, form);
  return result?.error ? Response.json({ detail: result.error }, { status: 422 }) : Response.json({ ok: true });
}
