"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { dismissUntilNextPeriod, RETENTION_CHOICES, saveRetentionMonths } from "@/lib/cleanup";
import { deleteInvitationCompletely } from "@/lib/invitations";

const MAX_BULK_DELETE = 200;

function refreshAdmin() {
  revalidatePath("/admin");
  revalidatePath("/admin/thiep");
  revalidatePath("/admin/don-dep");
}

export async function setRetentionMonths(months: number) {
  await requireAdmin();
  if (!(RETENTION_CHOICES as readonly number[]).includes(months)) return;
  await saveRetentionMonths(months);
  refreshAdmin();
}

/** Ẩn thông báo dọn dẹp tới kỳ (tháng) sau */
export async function dismissCleanupNotice() {
  await requireAdmin();
  await dismissUntilNextPeriod();
  refreshAdmin();
}

/** Xoá hẳn nhiều thiệp: thiệp, album ảnh riêng, file ảnh, file nhạc, RSVP và lời chúc */
export async function deleteInvitations(ids: string[]): Promise<{ deleted: number }> {
  await requireAdmin();
  const unique = [...new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [])].slice(0, MAX_BULK_DELETE);
  for (const id of unique) await deleteInvitationCompletely(id);
  refreshAdmin();
  return { deleted: unique.length };
}
