// Dùng chung cho client và server: không import module chỉ chạy trên server.

export const PERMISSIONS = ["create", "edit", "delete", "users"] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  create: "Thêm mới",
  edit: "Sửa",
  delete: "Xoá",
  users: "Quản lý người dùng",
};

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}

/** "create,edit" → ["create","edit"]; bỏ giá trị lạ và trùng lặp. */
export function parsePermissions(raw: string | null | undefined): Permission[] {
  const set = new Set((raw ?? "").split(",").map((s) => s.trim()).filter(isPermission));
  return PERMISSIONS.filter((p) => set.has(p));
}

/** Ghi vào DB theo thứ tự chuẩn, đã lọc giá trị hợp lệ. */
export function serializePermissions(list: readonly unknown[]): string {
  const set = new Set(list.filter(isPermission));
  return PERMISSIONS.filter((p) => set.has(p)).join(",");
}

export function userPermissions(user: { role: string; permissions: string }): Permission[] {
  if (user.role === "ADMIN") return [...PERMISSIONS];
  if (user.role === "STAFF") return parsePermissions(user.permissions);
  return [];
}
