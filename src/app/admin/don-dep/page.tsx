import { AdminTabs } from "@/components/admin/admin-tabs";
import { CleanupList } from "@/components/admin/cleanup-list";
import { SiteHeader } from "@/components/site/site-header";
import { requireStaff } from "@/lib/auth";
import { currentPeriod, getCleanupSettings, listStaleInvitations, RETENTION_CHOICES } from "@/lib/cleanup";

export const metadata = { title: "Dọn dẹp" };

export default async function CleanupPage() {
  const session = await requireStaff();
  const { months, dismissedPeriod } = await getCleanupSettings();
  const stale = await listStaleInvitations(months);

  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <h1 className="caps-display pt-12 pb-8 text-4xl md:pt-16 md:text-6xl">Quản trị</h1>
        <AdminTabs current="/admin/don-dep" permissions={session.permissions} />
        <p className="mt-8 max-w-2xl text-sm leading-relaxed text-muted">
          Mỗi tháng, trang quản trị nhắc những thiệp đã qua ngày cưới (sự kiện cuối cùng trong thiệp) quá số tháng bên dưới; thiệp chưa nhập ngày thì tính theo ngày tạo. Xoá thiệp sẽ xoá luôn ảnh, nhạc, danh sách khách xác nhận và
          lời chúc của thiệp đó – không khôi phục được.
        </p>
        <CleanupList
          canEdit={session.permissions.includes("edit")}
          canDelete={session.permissions.includes("delete")}
          months={months}
          choices={[...RETENTION_CHOICES]}
          snoozed={dismissedPeriod === currentPeriod()}
          items={stale.map((s) => ({ ...s, createdAt: s.createdAt.toISOString() }))}
        />
      </main>
    </>
  );
}
