import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { userPermissions, type Permission } from "./permissions";

const COOKIE = "nx_session";
const MAX_AGE = 60 * 60 * 24 * 30;

export type Role = "VIEWER" | "STAFF" | "ADMIN";
export type Session = { userId: string; name: string; role: Role };
export type StaffSession = Session & { permissions: Permission[] };

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET trong .env phải dài tối thiểu 32 ký tự");
  return new TextEncoder().encode(value);
}

export async function createSession(user: { id: string; name: string; role: string }) {
  const token = await new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    return {
      userId: payload.sub,
      name: String(payload.name ?? ""),
      role: payload.role === "ADMIN" ? "ADMIN" : payload.role === "STAFF" ? "STAFF" : "VIEWER",
    };
  } catch {
    return null;
  }
}

/**
 * Vai trò và quyền luôn được đọc lại từ DB, không chỉ tin vào token.
 * ADMIN có mọi quyền; STAFF theo `permissions`. Trả null nếu không phải nhân sự hoặc thiếu quyền.
 */
export async function getStaffSession(permission?: Permission): Promise<StaffSession | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({ where: { id: session.userId }, select: { role: true, name: true, permissions: true } });
  if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) return null;
  const permissions = userPermissions(user);
  if (permission && !permissions.includes(permission)) return null;
  return { ...session, name: user.name, role: user.role, permissions };
}

/** Chưa đăng nhập → /login; không phải nhân sự → "/"; thiếu quyền → /admin kèm thông báo. */
export async function requireStaff(permission?: Permission): Promise<StaffSession> {
  if (!(await getSession())) redirect("/login?next=/admin");
  const staff = await getStaffSession();
  if (!staff) redirect("/");
  if (permission && !staff.permissions.includes(permission)) redirect("/admin?khong-du-quyen=1");
  return staff;
}

export const NO_PERMISSION = "Bạn không có quyền thực hiện thao tác này.";

/** Server action cần quyền: ném lỗi (không redirect) để thao tác bị từ chối rõ ràng. */
export async function assertStaff(permission: Permission): Promise<StaffSession> {
  const staff = await getStaffSession(permission);
  if (!staff) throw new Error(NO_PERMISSION);
  return staff;
}

/** Nhân sự bất kỳ (ADMIN hoặc STAFF), không đòi quyền cụ thể. */
export const getAdminSession = () => getStaffSession();
export const requireAdmin = () => requireStaff();

/** Chỉ cho phép chuyển hướng nội bộ để tránh open redirect. */
export function safeNext(value: unknown) {
  const s = typeof value === "string" ? value : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}
