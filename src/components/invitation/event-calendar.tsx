"use client";

import { useEffect, useState } from "react";
import { eventTimestamp, monthGrid, type InvitationEvent } from "@/lib/invitation";

const WEEK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** Lịch tháng của ngày cưới + đếm ngược */
export function EventCalendar({ event }: { event: InvitationEvent }) {
  const grid = monthGrid(event.date);
  if (!grid) return null;
  return (
    <div className="rounded-2xl bg-inv-surface p-6 ring-1 ring-inv-accent/15">
      <p className="text-center font-display text-2xl">
        Tháng {grid.month} · {grid.year}
      </p>
      <div className="mt-5 grid grid-cols-7 gap-y-2 text-center text-sm">
        {WEEK.map((w) => (
          <span key={w} className="label text-inv-muted">
            {w}
          </span>
        ))}
        {grid.cells.map((d, i) => (
          <span key={i} className="flex justify-center">
            {d === grid.day ? (
              <span className="inv-pulse flex size-8 items-center justify-center rounded-full bg-inv-accent font-medium text-inv-surface">
                {d}
              </span>
            ) : (
              <span className="flex size-8 items-center justify-center text-inv-ink/80">{d ?? ""}</span>
            )}
          </span>
        ))}
      </div>
      <Countdown target={eventTimestamp(event)} />
    </div>
  );
}

/** Đếm ngược tới thời điểm sự kiện. Chỉ tính sau khi đã hiển thị ở trình duyệt – tránh lệch giờ server/client (hydration).
 *  className: khung bao (mặc định = kiểu trong lịch của mẫu cũ) – mẫu thư viện mới đặt kiểu riêng */
export function Countdown({ target, className = "mt-6 border-t border-inv-accent/15 pt-6" }: { target: number | null; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (target === null) return null;

  const left = now === null ? null : Math.max(0, target - now);
  const parts =
    left === null
      ? null
      : [
          [Math.floor(left / 864e5), "Ngày"],
          [Math.floor(left / 36e5) % 24, "Giờ"],
          [Math.floor(left / 6e4) % 60, "Phút"],
          [Math.floor(left / 1e3) % 60, "Giây"],
        ];

  return (
    <div className={className}>
      {left === 0 ? (
        <p className="text-center font-display text-xl italic text-inv-accent">Hôm nay là ngày chung đôi!</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 text-center" aria-live="off">
          {(parts ?? [["–", "Ngày"], ["–", "Giờ"], ["–", "Phút"], ["–", "Giây"]]).map(([v, label]) => (
            <div key={label as string}>
              <p className="overflow-hidden font-display text-3xl tabular-nums lining-nums">
                {/* key đổi theo giá trị → số mới trượt xuống mỗi khi thay đổi */}
                <span key={String(v)} className="inv-tick">
                  {v}
                </span>
              </p>
              <p className="label mt-1 text-inv-muted">{label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
