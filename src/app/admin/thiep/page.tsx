import Link from "next/link";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { CleanupNotice } from "@/components/admin/cleanup-notice";
import { CreateInvitationForm } from "@/components/admin/invitation/create-invitation-form";
import { PhotoImg } from "@/components/gallery/photo-img";
import { SiteHeader } from "@/components/site/site-header";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dotDate, getTemplate, parseEventsJson } from "@/lib/invitation";
import { photoViewSelect } from "@/lib/photos";
import { zlTemplateId } from "@/lib/zl/overrides";
import { listZlTemplates, zlAssetUrl } from "@/lib/zl/store";

export const metadata = { title: "Thiệp cưới" };

type Props = { searchParams: Promise<{ mau?: string }> };

export default async function InvitationsAdminPage({ searchParams }: Props) {
  const session = await requireStaff();
  const [invitations, zlTemplates, { mau }] = await Promise.all([
    db.invitation.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { rsvps: true, wishes: true } } },
    }),
    listZlTemplates(),
    searchParams,
  ]);
  const zlName = new Map(zlTemplates.map((t) => [t.id, t.name]));
  const zlThumbs = new Map(zlTemplates.flatMap((t) => (t.thumbnail ? [[t.id, zlAssetUrl(t.id, t.thumbnail)] as const] : [])));
  /** Nhãn mẫu trên thẻ thiệp: "Nhóm · Tên" (mẫu thường) hoặc "ZenLove · Tên" */
  const templateLabel = (template: string) => {
    const zlId = zlTemplateId(template);
    if (zlId) return `ZenLove · ${zlName.get(zlId) ?? zlId}`;
    const t = getTemplate(template);
    return `${t.group} · ${t.name}`;
  };
  // ?mau=<id> (từ thư viện mẫu) – chỉ nhận mẫu có thật
  const presetZl = mau ? zlTemplateId(mau) : null;
  const preset = mau && (presetZl ? zlName.has(presetZl) : getTemplate(mau).id === mau) ? mau : undefined;

  // Ảnh cover của từng thiệp (cover đã chọn hoặc ảnh đầu tiên trong album của thiệp)
  const albums = await db.album.findMany({
    where: { id: { in: invitations.map((i) => i.albumId) } },
    select: { id: true, coverPhotoId: true, photos: { orderBy: { position: "asc" }, select: photoViewSelect } },
  });
  const coverOf = new Map(
    albums.map((a) => [a.id, a.photos.find((p) => p.id === a.coverPhotoId) ?? a.photos[0] ?? null]),
  );

  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <h1 className="caps-display pt-12 pb-8 text-4xl md:pt-16 md:text-6xl">Quản trị</h1>
        <AdminTabs current="/admin/thiep" permissions={session.permissions} />
        <CleanupNotice canEdit={session.permissions.includes("edit")} />

        {session.permissions.includes("create") && (
        <section id="tao-thiep" className="mt-10 border border-line p-6 md:p-8">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="label text-gold">Tạo thiệp cưới mới</h2>
            {zlTemplates.length > 0 && (
              <Link href="/admin/thiep/zenlove" className="label text-muted transition-colors hover:text-gold">
                Xem {zlTemplates.length} mẫu ZenLove →
              </Link>
            )}
          </div>
          <CreateInvitationForm
            zlTemplates={zlTemplates.map(({ id, name }) => ({ id, name }))}
            defaultTemplate={preset}
          />
        </section>
        )}

        {invitations.length === 0 ? (
          <p className="mt-12 text-sm text-muted">Chưa có thiệp nào.</p>
        ) : (
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {invitations.map((inv, i) => {
              const cover = coverOf.get(inv.albumId);
              const event = parseEventsJson(inv.events)[0];
              // Thiệp mẫu ZenLove chưa có ảnh trong album → ảnh đại diện của mẫu
              const zlId = zlTemplateId(inv.template);
              const zlThumb = !cover && zlId ? zlThumbs.get(zlId) : undefined;
              return (
                <li key={inv.id} className="adm-in" style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}>
                  <Link href={`/admin/thiep/${inv.id}`} className="group block overflow-hidden rounded-2xl bg-card shadow-soft">
                    <div className="aspect-4/3 overflow-hidden bg-surface">
                      {cover && (
                        <PhotoImg
                          photo={cover}
                          sizes="(min-width: 1024px) 33vw, 50vw"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      )}
                      {zlThumb && (
                        // eslint-disable-next-line @next/next/no-img-element -- ảnh của mẫu phục vụ qua /zl/<id>/assets
                        <img
                          src={zlThumb}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="p-5">
                      <p className="flex items-center justify-between gap-3">
                        <span className="label text-muted">{templateLabel(inv.template)}</span>
                        <span className={`label ${inv.published ? "text-gold" : "text-muted"}`}>
                          {inv.published ? "● Đã xuất bản" : "Bản nháp"}
                        </span>
                      </p>
                      <p className="mt-3 font-display text-2xl transition-colors group-hover:text-gold">
                        {inv.groomName} &amp; {inv.brideName}
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        {event ? dotDate(event.date) : "Chưa có ngày"} · {inv._count.rsvps} xác nhận · {inv._count.wishes} lời chúc
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
