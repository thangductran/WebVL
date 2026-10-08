import Link from "next/link";

const TABS = [
  ["/admin", "Album ảnh"],
  ["/admin/thiep", "Thiệp cưới"],
  ["/admin/don-dep", "Dọn dẹp"],
] as const;

/** Chuyển giữa các khu vực quản trị */
export function AdminTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Khu vực quản trị" className="label flex gap-8 border-b border-line">
      {TABS.map(([href, text]) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? "page" : undefined}
          className="border-b border-transparent pb-3 text-muted transition-colors hover:text-ink aria-[current=page]:border-gold aria-[current=page]:text-ink"
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}
