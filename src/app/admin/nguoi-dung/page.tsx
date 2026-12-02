import { createUser, deleteUser, updateUser } from "@/app/actions/users";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { UserForm } from "@/components/admin/user-form";
import { SiteHeader } from "@/components/site/site-header";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { PERMISSION_LABELS, userPermissions } from "@/lib/permissions";

export const metadata = { title: "Người dùng" };

const dateFmt = (d: Date) =>
  d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

const badge = "label rounded-full border border-line px-3 py-1 text-muted";

export default async function UsersPage() {
  const session = await requireStaff("users");
  const users = await db.user.findMany({ orderBy: [{ role: "asc" }, { createdAt: "asc" }] });
  const adminCount = users.filter((u) => u.role === "ADMIN").length;
  const isAdmin = session.role === "ADMIN";

  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <h1 className="caps-display pt-12 pb-8 text-4xl md:pt-16 md:text-6xl">Quản trị</h1>
        <AdminTabs current="/admin/nguoi-dung" permissions={session.permissions} />

        <section className="mt-10 border border-line p-6 md:p-8">
          <h2 className="label mb-6 text-gold">Thêm người dùng</h2>
          <UserForm action={createUser} submitLabel="Tạo người dùng" grantable={session.permissions} />
        </section>

        <ul className="mt-12 divide-y divide-line border-y border-line">
          {users.map((u) => {
            const perms = userPermissions(u);
            const self = u.id === session.userId;
            const locked = u.role === "ADMIN" && !isAdmin;
            const canDelete = !self && !locked && !(u.role === "ADMIN" && adminCount <= 1);
            return (
              <li key={u.id} className="py-5">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div className="min-w-48 flex-1">
                    <p className="font-display text-xl">
                      {u.name}
                      {self && <span className="label ml-3 text-gold">Bạn</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {u.email} · Tạo {dateFmt(u.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {u.role === "ADMIN" ? (
                      <span className={`${badge} border-gold text-gold`}>Quản trị viên · toàn quyền</span>
                    ) : u.role === "STAFF" ? (
                      perms.length ? perms.map((p) => <span key={p} className={badge}>{PERMISSION_LABELS[p]}</span>) : <span className={badge}>Chỉ xem</span>
                    ) : (
                      <span className={badge}>Không vào được quản trị</span>
                    )}
                  </div>
                  {canDelete && (
                    <ConfirmSubmit
                      action={deleteUser.bind(null, u.id)}
                      message={`Xoá người dùng ${u.name} (${u.email})? Không thể hoàn tác.`}
                      className="label text-red-700 hover:text-red-800"
                    >
                      Xoá
                    </ConfirmSubmit>
                  )}
                </div>
                {!locked && (
                  <details className="mt-4">
                    <summary className="label cursor-pointer text-muted transition-colors hover:text-ink">Sửa</summary>
                    <div className="mt-4">
                      <UserForm
                        action={updateUser.bind(null, u.id)}
                        submitLabel="Lưu thay đổi"
                        defaults={{ name: u.name, email: u.email, permissions: perms }}
                        fullAccess={u.role === "ADMIN"}
                        lockPermissions={self}
                        grantable={session.permissions}
                      />
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
