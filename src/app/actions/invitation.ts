"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff, getStaffSession, NO_PERMISSION } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { emptyEvent, getTemplate, parseContent, type WishView } from "@/lib/invitation";
import { deleteInvitationCompletely, INVITATION_ALBUM_CATEGORY, uniqueInvitationSlug } from "@/lib/invitations";
import { parseOverrides, zlTemplateId } from "@/lib/zl/overrides";
import { hasZlTemplate } from "@/lib/zl/store";

const field = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);

const DEFAULT_MESSAGE =
  "Trân trọng kính mời bạn đến chung vui cùng gia đình chúng tôi trong ngày trọng đại. Sự hiện diện của bạn là niềm vinh hạnh cho gia đình chúng tôi.";

// ---------- Admin ----------

export async function createInvitation(_: FormState, form: FormData): Promise<FormState> {
  if (!(await getStaffSession("create"))) return { error: NO_PERMISSION };
  const groomName = field(form, "groomName", 60);
  const brideName = field(form, "brideName", 60);
  if (!groomName || !brideName) return { error: "Cần nhập tên chú rể và cô dâu." };

  // Sự kiện mẫu sau 3 tháng để admin sửa lại
  const date = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  const slug = await uniqueInvitationSlug(groomName, brideName);

  const requested = field(form, "template", 80);
  const zlId = zlTemplateId(requested);
  if (zlId && !(await hasZlTemplate(zlId))) return { error: "Mẫu ZenLove này chưa được nhập trên máy chủ." };

  const album = await db.album.create({
    data: { category: INVITATION_ALBUM_CATEGORY, slug: randomUUID(), title: `Thiệp ${groomName} & ${brideName}` },
  });
  const invitation = await db.invitation.create({
    data: {
      slug,
      template: zlId ? requested : getTemplate(requested).id,
      groomName,
      brideName,
      message: DEFAULT_MESSAGE,
      events: JSON.stringify([{ ...emptyEvent(), date }]),
      albumId: album.id,
    },
  });
  redirect(`/admin/thiep/${invitation.id}`);
}

/** templateData: chỉ thiệp mẫu ZenLove – chữ/ảnh sửa trên thiệp (undefined = giữ nguyên) */
export async function saveInvitation(id: string, raw: unknown, templateData?: unknown): Promise<FormState> {
  if (!(await getStaffSession("edit"))) return { error: NO_PERMISSION };
  const parsed = parseContent(raw);
  if (!parsed.ok) return { error: parsed.error };
  const { events, effects, ...rest } = parsed.value;
  const zlId = zlTemplateId(rest.template);
  if (zlId && !(await hasZlTemplate(zlId))) return { error: "Mẫu ZenLove này chưa được nhập trên máy chủ." };
  const inv = await db.invitation.update({
    where: { id },
    data: {
      ...rest,
      events: JSON.stringify(events),
      effects: JSON.stringify(effects),
      particles: effects.particle !== "none",
      ...(templateData === undefined ? {} : { templateData: JSON.stringify(parseOverrides(templateData)) }),
    },
    select: { slug: true },
  });
  revalidatePath(`/thiep/${inv.slug}`);
  return { ok: true };
}

export async function setInvitationPublished(id: string, published: boolean) {
  await assertStaff("edit");
  const inv = await db.invitation.update({ where: { id }, data: { published: Boolean(published) }, select: { slug: true } });
  revalidatePath(`/thiep/${inv.slug}`);
  revalidatePath("/admin/thiep");
}

export async function deleteInvitation(id: string) {
  await assertStaff("delete");
  await deleteInvitationCompletely(id);
  redirect("/admin/thiep");
}

export async function setWishHidden(id: string, hidden: boolean) {
  await assertStaff("edit");
  await db.wish.update({ where: { id }, data: { hidden: Boolean(hidden) } });
}

export async function deleteWish(id: string) {
  await assertStaff("delete");
  await db.wish.delete({ where: { id } });
}

export async function deleteRsvp(id: string) {
  await assertStaff("delete");
  await db.rsvp.delete({ where: { id } });
}

// ---------- Khách (công khai) ----------

/** Ô ẩn "website": người thật không thấy nên để trống; bot tự điền → bỏ qua âm thầm. */
const isBot = (form: FormData) => String(form.get("website") ?? "") !== "";

async function openInvitation(slug: string) {
  return db.invitation.findFirst({
    where: { slug, published: true },
    select: { id: true, rsvpEnabled: true, wishesEnabled: true },
  });
}

export async function submitRsvp(slug: string, _: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true };
  const inv = await openInvitation(slug);
  if (!inv?.rsvpEnabled) return { error: "Thiệp không nhận xác nhận tham dự." };

  const name = field(form, "name", 80);
  const attending = form.get("attending");
  const guests = Math.min(20, Math.max(1, Number(form.get("guests")) || 1));
  const side = ["groom", "bride"].includes(String(form.get("side"))) ? String(form.get("side")) : "";
  if (!name) return { error: "Vui lòng nhập tên của bạn." };
  if (attending !== "yes" && attending !== "no") return { error: "Vui lòng chọn có tham dự hay không." };

  await db.rsvp.create({
    data: {
      invitationId: inv.id,
      name,
      phone: field(form, "phone", 20),
      attending: attending === "yes",
      guests: attending === "yes" ? guests : 0,
      side,
      note: field(form, "note", 300),
    },
  });
  return { ok: true };
}

export type WishState = { error?: string; wish?: WishView } | null;

export async function submitWish(slug: string, _: WishState, form: FormData): Promise<WishState> {
  if (isBot(form)) return {};
  const inv = await openInvitation(slug);
  if (!inv?.wishesEnabled) return { error: "Thiệp không nhận lời chúc." };

  const name = field(form, "name", 60);
  const message = field(form, "message", 500);
  if (!name || !message) return { error: "Vui lòng nhập tên và lời chúc." };

  const wish = await db.wish.create({
    data: { invitationId: inv.id, name, message },
    select: { id: true, name: true, message: true, createdAt: true },
  });
  revalidatePath(`/thiep/${slug}`);
  return { wish: { ...wish, createdAt: wish.createdAt.toISOString() } };
}
