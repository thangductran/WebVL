import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { SiteHeader } from "@/components/site/site-header";
import { requireStaff } from "@/lib/auth";
import { templateEngineEnabled } from "@/lib/template/engine-flag";
import { LIBRARY_DIRECTIONS, LIBRARY_TEMPLATES } from "@/lib/template/library/catalog";

export const metadata = { title: "Thư viện mẫu mới", robots: { index: false, follow: false } };

/** Cờ WEBVL_TEMPLATE_ENGINE đọc lúc chạy – không prerender lúc build */
export const dynamic = "force-dynamic";

const VARIANTS: [string, string][] = [
  ["", "Đầy đủ"],
  ["?opening=none", "Không màn mở"],
  ["?rsvp=0&wishes=0", "Tắt RSVP + lời chúc"],
  ["?events=1&photos=3", "1 sự kiện, 3 ảnh"],
  ["?sections=album:20,events:30,invitation:40", "Đổi thứ tự section"],
];

export default async function LibraryIndexPage() {
  // Kiểm quyền trước (đọc cookie → trang động); cờ đọc lúc chạy, không đóng băng lúc build
  const session = await requireStaff();
  if (!templateEngineEnabled()) notFound();
  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <h1 className="caps-display pt-12 pb-8 text-4xl md:pt-16 md:text-6xl">Quản trị</h1>
        <AdminTabs current="/admin/thiep" permissions={session.permissions} />
        <section className="mt-10">
          <h2 className="label text-gold">Thư viện mẫu mới · xem trước</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            5 thiết kế độc lập, dữ liệu mẫu (không phải thiệp thật). Chưa chọn được cho thiệp – chạy song song thư viện cũ. Form RSVP / lời chúc ở chế độ xem
            trước, không gửi.
          </p>
          <ul className="mt-10 grid gap-6 md:grid-cols-2">
            {LIBRARY_TEMPLATES.map((t) => {
              const c = t.theme.colors;
              return (
                <li key={t.id} className="rounded-2xl border border-line bg-card p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="label text-muted">{LIBRARY_DIRECTIONS[t.metadata.design!]}</p>
                      <p className="mt-2 font-display text-3xl">{t.name}</p>
                    </div>
                    <div className="flex gap-1.5" aria-label="Bảng màu">
                      {[c.background, c.primary, c.secondary, c.accent].map((col, i) => (
                        <span key={i} className="size-6 rounded-full ring-1 ring-line" style={{ background: col }} />
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{t.metadata.description}</p>
                  <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                    {VARIANTS.map(([q, text]) => (
                      <Link key={q} href={`/admin/thiep/mau-moi/${t.id}${q}`} className="label text-gold hover:text-ink">
                        {text} ↗
                      </Link>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </>
  );
}
