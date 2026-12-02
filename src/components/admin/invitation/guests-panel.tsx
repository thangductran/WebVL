"use client";

import { useState, useTransition } from "react";
import { deleteRsvp, deleteWish, setWishHidden } from "@/app/actions/invitation";

export type RsvpRow = {
  id: string;
  name: string;
  phone: string;
  attending: boolean;
  guests: number;
  side: string;
  note: string;
  createdAt: string;
};
export type WishRow = { id: string; name: string; message: string; hidden: boolean; createdAt: string };

const SIDE: Record<string, string> = { groom: "Nhà trai", bride: "Nhà gái" };
const when = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

export function RsvpPanel({ invitationId, initial, canDelete }: { invitationId: string; initial: RsvpRow[]; canDelete: boolean }) {
  const [rows, setRows] = useState(initial);
  const [, startTransition] = useTransition();
  const yes = rows.filter((r) => r.attending);
  const people = yes.reduce((s, r) => s + r.guests, 0);

  function remove(id: string) {
    if (!confirm("Xoá phản hồi này?")) return;
    setRows((r) => r.filter((x) => x.id !== id));
    startTransition(() => deleteRsvp(id));
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {[
          [people, "Người tham dự"],
          [yes.length, "Phản hồi có"],
          [rows.length - yes.length, "Không thể đến"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-xl bg-card p-4 shadow-soft">
            <p className="font-display text-3xl lining-nums">{v}</p>
            <p className="label mt-1 text-muted">{l}</p>
          </div>
        ))}
      </div>
      <a href={`/api/admin/invitations/${invitationId}/rsvp`} className="btn-pill">
        Tải danh sách (Excel / CSV)
      </a>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Chưa có khách xác nhận.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card">
          {rows.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-4 p-4 text-sm">
              <div className="min-w-0">
                <p className="font-medium">
                  {r.name}{" "}
                  <span className={r.attending ? "text-gold" : "text-muted"}>
                    · {r.attending ? `Tham dự ${r.guests} người` : "Không thể đến"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  {[SIDE[r.side], r.phone, when(r.createdAt)].filter(Boolean).join(" · ")}
                </p>
                {r.note && <p className="mt-2 whitespace-pre-line">{r.note}</p>}
              </div>
              {canDelete && (
                <button type="button" onClick={() => remove(r.id)} className="label shrink-0 cursor-pointer text-red-700 hover:text-red-800">
                  Xoá
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function WishesPanel({ initial, canEdit, canDelete }: { initial: WishRow[]; canEdit: boolean; canDelete: boolean }) {
  const [rows, setRows] = useState(initial);
  const [, startTransition] = useTransition();

  function toggle(id: string, hidden: boolean) {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, hidden } : x)));
    startTransition(() => setWishHidden(id, hidden));
  }
  function remove(id: string) {
    if (!confirm("Xoá lời chúc này?")) return;
    setRows((r) => r.filter((x) => x.id !== id));
    startTransition(() => deleteWish(id));
  }

  if (rows.length === 0) return <p className="text-sm text-muted">Chưa có lời chúc.</p>;
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-card">
      {rows.map((w) => (
        <li key={w.id} className={`flex items-start justify-between gap-4 p-4 text-sm ${w.hidden ? "opacity-50" : ""}`}>
          <div className="min-w-0">
            <p className="font-medium">
              {w.name} <span className="text-xs font-normal text-muted">· {when(w.createdAt)}</span>
            </p>
            <p className="mt-1 whitespace-pre-line">{w.message}</p>
          </div>
          <div className="flex shrink-0 gap-4">
            {canEdit && (
              <button type="button" onClick={() => toggle(w.id, !w.hidden)} className="label cursor-pointer text-muted hover:text-ink">
                {w.hidden ? "Hiện" : "Ẩn"}
              </button>
            )}
            {canDelete && (
              <button type="button" onClick={() => remove(w.id)} className="label cursor-pointer text-red-700 hover:text-red-800">
                Xoá
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
