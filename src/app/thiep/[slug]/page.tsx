import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { InvitationView } from "@/components/invitation/invitation-view";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanGuestName, dotDate, GUEST_PARAM, weekdayName } from "@/lib/invitation";
import { loadInvitationView, visibleWishes } from "@/lib/invitations";
import { photoSrc } from "@/lib/photo-urls";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Thiệp chưa xuất bản chỉ admin xem được (để kiểm tra trước khi gửi) */
async function findInvitation(slug: string) {
  const inv = await db.invitation.findUnique({ where: { slug } });
  if (!inv) return null;
  if (!inv.published && !(await getAdminSession())) return null;
  return inv;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const inv = await findInvitation(slug);
  if (!inv) return { title: "Không tìm thấy thiệp" };

  const view = await loadInvitationView(inv);
  const event = view.events[0];
  const title = `Thiệp cưới ${view.groomName} & ${view.brideName}`;
  const description = event
    ? `${weekdayName(event.date)}, ${dotDate(event.date).replace(/ \. /g, "/")}${event.venue ? ` · ${event.venue}` : ""}`
    : "Trân trọng kính mời bạn đến chung vui.";

  // Ảnh xem trước khi chia sẻ link (Zalo, Facebook, Messenger) cần URL tuyệt đối
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const image = view.cover && host ? `${proto}://${host}${photoSrc(view.cover.id, 1600)}` : undefined;

  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website", images: image ? [{ url: image }] : undefined },
  };
}

export default async function InvitationPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const inv = await findInvitation(slug);
  if (!inv) notFound();

  const [view, wishes] = await Promise.all([loadInvitationView(inv), visibleWishes(inv.id)]);
  const guest = cleanGuestName((await searchParams)[GUEST_PARAM]);

  return (
    <>
      {!inv.published && (
        <p className="label fixed top-0 inset-x-0 z-[70] bg-ink py-2 text-center text-paper">
          Bản nháp – chỉ admin thấy. Xuất bản trong trang quản trị để khách xem được.
        </p>
      )}
      <InvitationView data={view} guest={guest} wishes={wishes} />
    </>
  );
}
