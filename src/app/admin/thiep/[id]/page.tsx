import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteInvitation } from "@/app/actions/invitation";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { InvitationEditor, type ZlEditorData } from "@/components/admin/invitation/invitation-editor";
import { SiteHeader } from "@/components/site/site-header";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { qrUrl } from "@/lib/gift-qr";
import { loadInvitationView, toContent } from "@/lib/invitations";
import { parseOverridesJson, photoIdOf, zlTemplateId, type ZlOverrides } from "@/lib/zl/overrides";
import { listZlTemplates, loadZlTemplate } from "@/lib/zl/store";

export const metadata = { title: "Chỉnh sửa thiệp" };

type Props = { params: Promise<{ id: string }> };

/** Bỏ "Thay ảnh" trỏ tới ảnh đã xoá khỏi album (render cũng bỏ) – để mở editor không báo "chưa lưu" vô cớ */
function withoutDeletedPhotos(overrides: ZlOverrides, albumIds: Set<string>): ZlOverrides {
  const media = Object.fromEntries(Object.entries(overrides.media).filter(([, src]) => albumIds.has(photoIdOf(src) ?? "")));
  return { ...overrides, media };
}

/** Thiệp mẫu ZenLove: danh sách mẫu, chữ của mẫu đang dùng, loại ảnh, phần đã sửa. undefined = thiệp thường */
async function loadZlEditorData(
  template: string,
  templateData: string,
  albumIds: Set<string>,
  giftQr: ZlEditorData["giftQr"],
): Promise<ZlEditorData | undefined> {
  const id = zlTemplateId(template);
  if (!id) return undefined;
  const [templates, loaded] = await Promise.all([listZlTemplates(), loadZlTemplate(id)]);
  const media = (loaded?.config.extensions as { "x-source-media"?: Record<string, { kind?: string }> } | undefined)?.["x-source-media"] ?? {};
  // Ô lịch/đếm ngược do runtime ghi → không liệt kê, không gửi bản nháp (sửa tay không có tác dụng)
  const dynamic = new Set(loaded?.meta.dynamicSlots ?? []);
  return {
    templateId: id,
    templates: templates.map(({ id, name, engine }) => ({ id, name, engine })),
    slots: (loaded?.meta.slots ?? []).filter((s) => !dynamic.has(s.id)),
    guestSlots: loaded?.meta.guestSlots ?? [],
    mediaKinds: Object.fromEntries(Object.entries(media).map(([key, m]) => [key, m?.kind ?? "image"])),
    overrides: withoutDeletedPhotos(parseOverridesJson(templateData), albumIds),
    bindings: loaded?.meta.bindings ?? {},
    photoSlots: loaded?.meta.photos ?? [],
    giftQr,
    form: {
      eventTitles: loaded?.meta.eventTitles ?? [],
      eventCount: loaded?.meta.eventCount ?? 1,
      usesFamily: loaded?.meta.usesFamily ?? true,
    },
  };
}

export default async function InvitationEditPage({ params }: Props) {
  const session = await requireStaff();
  const { id } = await params;
  const inv = await db.invitation.findUnique({
    where: { id },
    include: { rsvps: { orderBy: { createdAt: "desc" } }, wishes: { orderBy: { createdAt: "desc" } } },
  });
  if (!inv) notFound();

  const [view, album] = await Promise.all([
    loadInvitationView(inv),
    db.album.findUnique({ where: { id: inv.albumId }, select: { coverPhotoId: true } }),
  ]);
  const zl = await loadZlEditorData(inv.template, inv.templateData, new Set(view.photos.map((p) => p.id)), {
    groom: qrUrl(inv.giftQrGroom),
    bride: qrUrl(inv.giftQrBride),
  });

  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-[1400px] px-5 pb-24 md:px-10">
        <div className="flex flex-col gap-4 pt-10 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <Link href="/admin/thiep" className="label text-muted transition-colors hover:text-gold">
              ← Thiệp cưới
            </Link>
            <h1 className="caps-display mt-4 text-3xl md:text-5xl">
              {inv.groomName} &amp; {inv.brideName}
            </h1>
          </div>
          {session.permissions.includes("delete") && (
            <ConfirmSubmit
              action={deleteInvitation.bind(null, inv.id)}
              message="Xoá thiệp này cùng toàn bộ ảnh, nhạc, xác nhận tham dự và lời chúc? Không thể hoàn tác."
              className="label text-red-700 hover:text-red-800"
            >
              Xoá thiệp
            </ConfirmSubmit>
          )}
        </div>

        <InvitationEditor
          permissions={session.permissions}
          id={inv.id}
          slug={inv.slug}
          albumId={inv.albumId}
          published={inv.published}
          content={toContent(inv)}
          photos={view.photos}
          coverId={album?.coverPhotoId ?? null}
          musicUrl={view.musicUrl}
          rsvps={inv.rsvps.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
          wishes={inv.wishes.map((w) => ({ id: w.id, name: w.name, message: w.message, hidden: w.hidden, createdAt: w.createdAt.toISOString() }))}
          zl={zl}
        />
      </main>
    </>
  );
}
