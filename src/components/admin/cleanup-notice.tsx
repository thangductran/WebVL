import Link from "next/link";
import { dismissCleanupNotice } from "@/app/actions/cleanup";
import { formatBytes } from "@/lib/bytes";
import { cleanupNotice } from "@/lib/cleanup";

/** Nhắc admin hằng tháng: có thiệp cũ nên xoá để giải phóng dung lượng */
export async function CleanupNotice({ canEdit }: { canEdit: boolean }) {
  const notice = await cleanupNotice();
  if (!notice) return null;
  return (
    <div role="status" className="adm-in mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-gold/40 bg-gold/8 px-5 py-4">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-6 shrink-0 text-gold">
        <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <p className="min-w-0 flex-1 text-sm leading-relaxed">
        <strong className="font-medium">Dọn dẹp tháng này:</strong> có {notice.count} thiệp đã qua ngày cưới hơn {notice.months} tháng, đang chiếm{" "}
        <strong className="font-medium">{formatBytes(notice.bytes)}</strong>. Xoá các thiệp không còn dùng để giải phóng dung lượng.
      </p>
      <div className="flex items-center gap-4">
        <Link href="/admin/don-dep" className="label rounded-full bg-ink px-5 py-2.5 text-paper transition-colors hover:bg-gold">
          Xem &amp; dọn
        </Link>
        {canEdit && (
          <form action={dismissCleanupNotice}>
            <button type="submit" className="label cursor-pointer text-muted transition-colors hover:text-ink">
              Nhắc lại tháng sau
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
