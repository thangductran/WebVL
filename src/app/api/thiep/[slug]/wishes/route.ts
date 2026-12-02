import { submitWish } from "@/app/actions/invitation";
import { db } from "@/lib/db";
import { visibleWishes } from "@/lib/invitations";
import { readSmallJson } from "@/lib/zl/request";

type Params = { params: Promise<{ slug: string }> };

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Lời chúc hiện trong thiệp mẫu ZenLove (public/zl/runtime.js) */
export async function GET(_req: Request, { params }: Params) {
  const { slug } = await params;
  const inv = await db.invitation.findFirst({ where: { slug, published: true, wishesEnabled: true }, select: { id: true } });
  const wishes = inv ? await visibleWishes(inv.id) : [];
  return Response.json(
    { wishes: wishes.map(({ name, message }) => ({ name, message })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const body = await readSmallJson(req);
  if (!body) return Response.json({ detail: "Dữ liệu không hợp lệ." }, { status: 400 });

  const form = new FormData();
  form.set("website", text(body.website));
  form.set("name", text(body.name));
  form.set("message", text(body.message));
  const result = await submitWish(slug, null, form);
  return result?.error ? Response.json({ detail: result.error }, { status: 422 }) : Response.json({ ok: true });
}
