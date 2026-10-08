import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteInvitation } from "@/app/actions/invitation";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { InvitationEditor } from "@/components/admin/invitation/invitation-editor";
import { SiteHeader } from "@/components/site/site-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadInvitationView, toContent } from "@/lib/invitations";

export const metadata = { title: "Chỉnh sửa thiệp" };

type Props = { params: Promise<{ id: string }> };

export default async function InvitationEditPage({ params }: Props) {
  const session = await requireAdmin();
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
          <ConfirmSubmit
            action={deleteInvitation.bind(null, inv.id)}
            message="Xoá thiệp này cùng toàn bộ ảnh, nhạc, xác nhận tham dự và lời chúc? Không thể hoàn tác."
            className="label text-red-700 hover:text-red-800"
          >
            Xoá thiệp
          </ConfirmSubmit>
        </div>

        <InvitationEditor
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
        />
      </main>
    </>
  );
}
