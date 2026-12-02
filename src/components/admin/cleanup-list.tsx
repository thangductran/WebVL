"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteInvitations, dismissCleanupNotice, setRetentionMonths } from "@/app/actions/cleanup";
import { formatBytes } from "@/lib/bytes";

type Item = {
  id: string;
  slug: string;
  groomName: string;
  brideName: string;
  createdAt: string;
  published: boolean;
  lastEventDate: string | null;
  photoCount: number;
  rsvpCount: number;
  wishCount: number;
  bytes: number;
};

type Props = { canEdit: boolean; canDelete: boolean; months: number; choices: number[]; snoozed: boolean; items: Item[] };

const viDate = (iso: string) =>
  new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

export function CleanupList({ canEdit, canDelete, months, choices, snoozed, items }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Chỉ tính các thiệp còn trong danh sách (danh sách đổi sau khi xoá / đổi số tháng)
  const chosen = items.filter((i) => selected.has(i.id));
  const chosenBytes = chosen.reduce((s, i) => s + i.bytes, 0);
  const totalBytes = items.reduce((s, i) => s + i.bytes, 0);
  const allChosen = items.length > 0 && chosen.length === items.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function changeMonths(value: number) {
    setStatus(null);
    startTransition(() => setRetentionMonths(value));
  }

  function remove() {
    if (chosen.length === 0) return;
    const names = chosen.map((i) => `• ${i.groomName} & ${i.brideName}`).join("\n");
    if (!confirm(`Xoá hẳn ${chosen.length} thiệp (${formatBytes(chosenBytes)})? Không khôi phục được.\n\n${names}`)) return;
    startTransition(async () => {
      const { deleted } = await deleteInvitations(chosen.map((i) => i.id));
      setSelected(new Set());
      setStatus(`Đã xoá ${deleted} thiệp, giải phóng khoảng ${formatBytes(chosenBytes)}.`);
    });
  }

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-b border-line pb-6">
        <label className="flex items-center gap-3 text-sm">
          <span className="label text-muted">Nhắc thiệp đã cưới quá</span>
          <select
            value={months}
            disabled={pending || !canEdit}
            onChange={(e) => changeMonths(Number(e.target.value))}
            className="cursor-pointer rounded-lg border border-line bg-card px-3 py-2 outline-none focus:border-gold"
          >
            {choices.map((m) => (
              <option key={m} value={m}>
                {m} tháng
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-muted">
          {items.length} thiệp · {formatBytes(totalBytes)}
        </p>
        {items.length > 0 && !snoozed && canEdit && (
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => dismissCleanupNotice())}
            className="label ml-auto cursor-pointer text-muted transition-colors hover:text-ink"
          >
            Nhắc lại tháng sau
          </button>
        )}
        {snoozed && items.length > 0 && <p className="label ml-auto text-muted">Đã hoãn nhắc tới tháng sau</p>}
      </div>

      {status && (
        <p key={status} role="status" className="adm-in mt-6 text-sm text-gold">
          {status}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-10 text-sm text-muted">Không có thiệp nào đã qua ngày cưới hơn {months} tháng. Chưa cần dọn dẹp.</p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {canDelete && (
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={allChosen}
                onChange={() => setSelected(allChosen ? new Set() : new Set(items.map((i) => i.id)))}
                className="size-4 accent-gold"
              />
              Chọn tất cả
            </label>
            )}
            {canDelete && (
            <button
              type="button"
              onClick={remove}
              disabled={pending || chosen.length === 0}
              className="label ml-auto inline-flex cursor-pointer items-center gap-2 rounded-full border border-red-700 px-5 py-2.5 text-red-700 transition-colors hover:bg-red-700 hover:text-paper disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-red-700"
            >
              {pending && <span aria-hidden className="size-3.5 animate-spin rounded-full border border-current border-t-transparent" />}
              {chosen.length > 0 ? `Xoá ${chosen.length} thiệp · ${formatBytes(chosenBytes)}` : "Xoá thiệp đã chọn"}
            </button>
            )}
          </div>

          <ul className="mt-4 divide-y divide-line border-y border-line">
            {items.map((i, n) => (
              <li key={i.id} className="adm-in" style={{ animationDelay: `${Math.min(n, 10) * 40}ms` }}>
                <label className="flex cursor-pointer flex-wrap items-center gap-x-5 gap-y-2 py-4">
                  {canDelete && <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} className="size-4 accent-gold" />}
                  <span className="min-w-48 flex-1">
                    <span className="block font-display text-xl">
                      {i.groomName} &amp; {i.brideName}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {i.lastEventDate ? `Ngày cưới ${i.lastEventDate.split("-").reverse().join("/")}` : "Chưa nhập ngày cưới"}
                      {` · Tạo ${viDate(i.createdAt)}`}
                      {i.published ? " · Đang xuất bản" : " · Bản nháp"}
                    </span>
                  </span>
                  <span className="text-xs text-muted">
                    {i.photoCount} ảnh · {i.rsvpCount} RSVP · {i.wishCount} lời chúc
                  </span>
                  <span className="w-20 text-right text-sm tabular-nums">{formatBytes(i.bytes)}</span>
                  <Link href={`/admin/thiep/${i.id}`} className="label text-gold hover:text-ink" onClick={(e) => e.stopPropagation()}>
                    Mở
                  </Link>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
