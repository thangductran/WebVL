import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { InvitationView } from "@/components/invitation/invitation-view";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanGuestName, dotDate, GUEST_PARAM, guestUrl, weekdayName } from "@/lib/invitation";
import { loadInvitationView, visibleWishes } from "@/lib/invitations";
import { loadTemplateLayout } from "@/lib/template/layout";
import { photoSrc } from "@/lib/photo-urls";
import { isZlTemplate } from "@/lib/zl/overrides";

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

/** Thiệp mẫu ZenLove: khoá phóng to (khách chỉ cuộn dọc trong thiệp) */
export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { slug } = await params;
  const inv = await db.invitation.findUnique({ where: { slug }, select: { template: true } });
  if (!inv || !isZlTemplate(inv.template)) return { themeColor: "#fbf8f3" };
  return { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#efe9e2" };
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
  const guest = cleanGuestName((await searchParams)[GUEST_PARAM]);

  // Mẫu ZenLove: thiệp là tài liệu HTML riêng (CSS toàn trang của mẫu) → nhúng iframe toàn màn hình, khoá vừa màn hình:
  // trang ngoài không cuộn/nảy/lệch ngang; iframe "width: 1px; min-width: 100%" vì Safari iOS nới iframe theo nội dung
  if (isZlTemplate(inv.template)) {
    return (
      <>
        <style>{"html,body{height:100%;overflow:hidden;overscroll-behavior:none;touch-action:pan-x pan-y}"}</style>
        {!inv.published && <DraftBanner />}
        <div className="fixed inset-0 overflow-hidden bg-paper">
          <iframe
            src={guestUrl(`/thiep/${inv.slug}/card`, guest)}
            title={`Thiệp cưới ${inv.groomName} & ${inv.brideName}`}
            allow="autoplay; fullscreen"
            scrolling="no"
            className="block h-dvh w-px min-w-full max-w-full border-0"
          />
        </div>
      </>
    );
  }

  const [view, wishes] = await Promise.all([loadInvitationView(inv), visibleWishes(inv.id)]);
  // Template Engine (chỉ mẫu đã chuyển, xem lib/template/engine-flag.ts); undefined = renderer cũ
  const layout = loadTemplateLayout(inv);

  return (
    <>
      {!inv.published && <DraftBanner />}
      <InvitationView data={view} guest={guest} wishes={wishes} layout={layout} />
    </>
  );
}

function DraftBanner() {
  return (
    <p className="label fixed top-0 inset-x-0 z-[70] bg-ink py-2 text-center text-paper">
      Bản nháp – chỉ admin thấy. Xuất bản trong trang quản trị để khách xem được.
    </p>
  );
}
