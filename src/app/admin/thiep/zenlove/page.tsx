import Link from "next/link";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { SiteHeader } from "@/components/site/site-header";
import { requireStaff } from "@/lib/auth";
import { ZL_PREFIX } from "@/lib/zl/overrides";
import { listZlTemplates, zlAssetUrl } from "@/lib/zl/store";

export const metadata = { title: "Mẫu thiệp ZenLove" };

/** Thư viện mẫu ZenLove đã nhập (scripts/zl-import.mjs): xem trước mẫu gốc, tạo thiệp từ mẫu */
export default async function ZenLoveTemplatesPage() {
  const session = await requireStaff();
  const templates = await listZlTemplates();

  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <h1 className="caps-display pt-12 pb-8 text-4xl md:pt-16 md:text-6xl">Quản trị</h1>
        <AdminTabs current="/admin/thiep" permissions={session.permissions} />

        <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/admin/thiep" className="label text-muted transition-colors hover:text-gold">
              ← Thiệp cưới
            </Link>
            <h2 className="mt-4 font-display text-3xl">Mẫu thiệp ZenLove ({templates.length})</h2>
          </div>
          <p className="max-w-md text-sm text-muted">
            Bấm “Xem trước” để mở mẫu gốc. Sau khi tạo thiệp, chữ và ảnh được sửa ngay trên thiệp trong trang chỉnh sửa.
          </p>
        </div>

        {templates.length === 0 ? (
          <p className="mt-12 text-sm text-muted">
            Chưa có mẫu nào trên máy chủ. Chạy <code>node --env-file=.env scripts/zl-import.mjs</code> để nhập mẫu.
          </p>
        ) : (
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {templates.map((t, i) => (
              <li key={t.id} className="adm-in flex flex-col overflow-hidden rounded-2xl bg-card shadow-soft" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                <div className="aspect-9/16 overflow-hidden bg-surface">
                  {t.thumbnail && (
                    // eslint-disable-next-line @next/next/no-img-element -- ảnh của mẫu phục vụ qua /zl/<id>/assets
                    <img src={zlAssetUrl(t.id, t.thumbnail)} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="label text-muted">{t.engine === "CANVAS" ? "Thiết kế tự do" : "Bố cục khối"}</p>
                  <p className="mt-2 font-display text-xl">{t.name}</p>
                  {t.description && <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted">{t.description}</p>}
                  <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                    <a href={`/zl/${t.id}/preview`} target="_blank" className="label text-muted transition-colors hover:text-gold">
                      Xem trước ↗
                    </a>
{session.permissions.includes("create") && (
                    <Link href={`/admin/thiep?mau=${encodeURIComponent(`${ZL_PREFIX}${t.id}`)}#tao-thiep`} className="label text-gold hover:text-ink">
                      Dùng mẫu này
                    </Link>
)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
