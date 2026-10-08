"use client";

import { useEffect, useState } from "react";
import { guestUrl } from "@/lib/invitation";
import { slugify } from "@/lib/slugify";
import { QrCode } from "./qr-code";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
      className="label shrink-0 cursor-pointer text-gold hover:text-ink"
    >
      {copied ? "Đã chép ✓" : "Chép link"}
    </button>
  );
}

export function SharePanel({ slug, published }: { slug: string; published: boolean }) {
  // origin chỉ có ở trình duyệt → lấy sau khi hiển thị (đúng cả khi chạy localhost lẫn tên miền thật)
  const [origin, setOrigin] = useState("");
  const [guests, setGuests] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;

  const url = `${origin}/thiep/${slug}`;
  const names = [...new Set(guests.split("\n").map((s) => s.trim()).filter(Boolean))].slice(0, 50);

  return (
    <div className="space-y-10">
      {!published && (
        <p className="rounded-lg bg-surface px-4 py-3 text-sm text-ink">
          Thiệp đang ở <strong>bản nháp</strong> – khách mở link sẽ báo không tìm thấy. Bấm <strong>Xuất bản</strong> ở trên trước khi gửi.
        </p>
      )}

      <section className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <QrCode url={url} fileName={`thiep-${slug}`} />
        <div className="min-w-0 flex-1">
          <p className="label text-muted">Link thiệp</p>
          <p className="mt-2 font-mono text-sm break-all">{url}</p>
          <div className="mt-3 flex gap-6">
            <CopyButton text={url} />
            <a href={url} target="_blank" rel="noopener noreferrer" className="label text-muted hover:text-ink">
              Mở thiệp ↗
            </a>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            In mã QR lên thiệp giấy hoặc gửi qua Zalo/Messenger. Khi đưa website lên tên miền thật, mở trang này từ tên miền đó để QR
            trỏ đúng địa chỉ.
          </p>
        </div>
      </section>

      <section>
        <p className="label text-muted">Link riêng cho từng khách</p>
        <p className="mt-2 text-sm text-muted">
          Mỗi dòng một tên – thiệp sẽ hiện <em>“Trân trọng kính mời {"<tên>"}”</em>.
        </p>
        <textarea
          rows={4}
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          placeholder={"Anh Minh & Chị Lan\nGia đình bác Hùng"}
          className="mt-3 block w-full rounded-lg border border-line bg-card px-3 py-2.5 text-[15px] outline-none focus:border-gold"
        />
        {names.length > 0 && (
          <ul className="mt-5 divide-y divide-line rounded-xl border border-line bg-card">
            {names.map((name) => {
              const link = guestUrl(url, name);
              return (
                <li key={name} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <QrCode url={link} fileName={`thiep-${slug}-${slugify(name)}`} size={96} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-xl">{name}</p>
                    <p className="mt-1 font-mono text-xs break-all text-muted">{link}</p>
                  </div>
                  <CopyButton text={link} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
