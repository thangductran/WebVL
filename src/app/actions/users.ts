"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { assertStaff, getStaffSession, NO_PERMISSION, type StaffSession } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { parsePermissions, serializePermissions, type Permission } from "@/lib/permissions";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
// bcrypt chỉ dùng 72 byte đầu của mật khẩu
const MAX_PASSWORD = 72;

const refresh = () => revalidatePath("/admin/nguoi-dung");

/** Quyền được chọn trong form, lọc giá trị lạ. */
function readPermissions(form: FormData): Permission[] {
  return parsePermissions(form.getAll("permissions").map(String).join(","));
}

function checkPassword(password: string, required: boolean): string | null {
  if (!password && !required) return null;
  if (password.length < MIN_PASSWORD) return `Mật khẩu cần tối thiểu ${MIN_PASSWORD} ký tự.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD) return `Mật khẩu tối đa ${MAX_PASSWORD} byte.`;
  return null;
}

/** Người không phải ADMIN chỉ được cấp những quyền mà chính họ đang có (tránh tự nâng quyền). */
const grantable = (actor: StaffSession, wanted: Permission[]) =>
  actor.role === "ADMIN" ? wanted : wanted.filter((p) => actor.permissions.includes(p));

export async function createUser(_: FormState, form: FormData): Promise<FormState> {
  const actor = await getStaffSession("users");
  if (!actor) return { error: NO_PERMISSION };

  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name || name.length > 80) return { error: "Tên cần 1–80 ký tự." };
  if (!EMAIL.test(email) || email.length > 120) return { error: "Email không hợp lệ." };
  const passwordError = checkPassword(password, true);
  if (passwordError) return { error: passwordError };

  const wanted = readPermissions(form);
  const permissions = grantable(actor, wanted);
  if (permissions.length !== wanted.length) return { error: "Bạn không thể cấp quyền mà chính bạn không có." };
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) return { error: "Email này đã được sử dụng." };

  await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 10), role: "STAFF", permissions: serializePermissions(permissions) },
  });
  refresh();
  return { ok: true };
}

export async function updateUser(userId: string, _: FormState, form: FormData): Promise<FormState> {
  const actor = await getStaffSession("users");
  if (!actor) return { error: NO_PERMISSION };

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "Không tìm thấy người dùng." };
  if (target.role === "ADMIN" && actor.role !== "ADMIN") return { error: "Chỉ quản trị viên mới sửa được tài khoản quản trị." };

  const name = String(form.get("name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!name || name.length > 80) return { error: "Tên cần 1–80 ký tự." };
  const passwordError = checkPassword(password, false);
  if (passwordError) return { error: passwordError };

  const data: { name: string; passwordHash?: string; permissions?: string; role?: string } = { name };
  if (password) data.passwordHash = await bcrypt.hash(password, 10);

  // Tài khoản ADMIN luôn toàn quyền; không tự đổi quyền của chính mình
  if (target.role !== "ADMIN" && target.id !== actor.userId) {
    const wanted = readPermissions(form);
    if (grantable(actor, wanted).length !== wanted.length) return { error: "Bạn không thể cấp quyền mà chính bạn không có." };
    // Quyền mà người sửa không có thì không được thu hồi hộ → giữ nguyên
    const kept = parsePermissions(target.permissions).filter((p) => !actor.permissions.includes(p));
    data.permissions = serializePermissions([...kept, ...wanted]);
    data.role = "STAFF";
  }

  await db.user.update({ where: { id: userId }, data });
  refresh();
  return { ok: true };
}

export async function deleteUser(userId: string) {
  const actor = await assertStaff("users");
  if (userId === actor.userId) throw new Error("Bạn không thể xoá chính mình.");

  const target = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!target) return;
  if (target.role === "ADMIN") {
    if (actor.role !== "ADMIN") throw new Error("Chỉ quản trị viên mới xoá được tài khoản quản trị.");
    if ((await db.user.count({ where: { role: "ADMIN" } })) <= 1) throw new Error("Không thể xoá quản trị viên cuối cùng.");
  }
  await db.user.delete({ where: { id: userId } });
  refresh();
}

