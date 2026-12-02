import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationView } from "@/components/invitation/invitation-view";
import { getLibraryDesign, LibraryDesignView } from "@/components/invitation/library";
import { requireStaff } from "@/lib/auth";
import { templateEngineEnabled } from "@/lib/template/engine-flag";
import { getLibraryTemplate, toOpeningTheme } from "@/lib/template/library/catalog";
import { loadLibraryFixture } from "@/lib/template/library/fixture";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Xem trước mẫu mới", robots: { index: false, follow: false } };

/** Cờ WEBVL_TEMPLATE_ENGINE đọc lúc chạy – không prerender lúc build */
export const dynamic = "force-dynamic";

/**
 * Xem trước một mẫu của thư viện mới bằng dữ liệu mẫu – cùng vỏ InvitationView với thiệp thật
 * (màn mở, hạt rơi, hiện dần, khoá cuộn), form RSVP / lời chúc ở chế độ xem trước (không gửi).
 * Chỉ admin; chỉ khi Template Engine bật (dev mặc định bật, production mặc định tắt → 404).
 */
export default async function LibraryPreviewPage({ params, searchParams }: Props) {
  await requireStaff();
  if (!templateEngineEnabled()) notFound();
  const { id } = await params;
  const base = getLibraryTemplate(id);
  const design = base && getLibraryDesign(base);
  if (!base || !design) notFound();

  const { def, data, wishes, guest } = await loadLibraryFixture(base, await searchParams);
  return (
    <InvitationView data={data} guest={guest} wishes={wishes} theme={toOpeningTheme(def)} stageClassName={design.stageClassName}>
      <LibraryDesignView def={def} data={data} guest={guest} wishes={wishes} formsPreview />
    </InvitationView>
  );
}
