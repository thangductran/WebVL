"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BINDING_LABELS, type ZlBinding } from "@/lib/zl/bindings";

export type ZlSlot = { id: string; sample: string; group?: string };

type Props = {
  slots: ZlSlot[];
  guestSlots: string[];
  /** Slot lấy chữ từ form (tên, ngày giờ, địa chỉ…) */
  bindings: Record<string, ZlBinding>;
  /** Chữ đang hiện khi chưa sửa tay: theo form nếu có liên kết, không thì chữ mẫu */
  base: Record<string, string>;
  /** Chữ sửa tay */
  values: Record<string, string>;
  /** undefined = bỏ sửa tay (về theo form / chữ mẫu) */
  onChange: (id: string, value: string | undefined) => void;
  /** Bấm vào một ô → khung xem trước cuộn tới chữ đó */
  onFocusSlot?: (id: string, reveal?: boolean) => void;
  /** Chữ vừa được bấm trên khung xem trước → mở nhóm, cuộn tới ô tương ứng */
  activeSlot?: string | null;
};

const input =
  "block w-full rounded-lg border border-line bg-card px-3 py-2 text-[15px] leading-snug outline-none transition-colors focus:border-gold";

/** Nhóm theo khu vực của thiệp (scripts/zl-import.mjs slotGroups) – thứ tự hiển thị */
const GROUPS: [string, string][] = [
  ["cover", "Bìa & lời mời"],
  ["family", "Gia đình hai bên"],
  ["event", "Ngày giờ & địa điểm"],
  ["story", "Câu chuyện"],
  ["gallery", "Album ảnh"],
  ["gift", "Mừng cưới"],
  ["rsvp", "Xác nhận tham dự"],
  ["wishes", "Lời chúc"],
  ["ending", "Lời cảm ơn"],
  ["content", "Nội dung khác"],
  ["ui", "Chữ trên nút & biểu mẫu"],
];

/** Toàn bộ chữ trong thiệp mẫu ZenLove, gom theo khu vực – sửa được cả chữ khó bấm trên khung xem trước */
export function ZlSlotsPanel({ slots, guestSlots, bindings, base, values, onChange, onFocusSlot, activeSlot }: Props) {
  const [query, setQuery] = useState("");
  const [onlyEdited, setOnlyEdited] = useState(false);
  const [showUi, setShowUi] = useState(false);
  const [open, setOpen] = useState<Set<string>>(() => new Set(["cover", "family", "event"]));
  const list = useRef<HTMLDivElement>(null);
  const edited = slots.filter((s) => values[s.id] !== undefined).length;
  const linked = slots.filter((s) => bindings[s.id]).length;
  const number = useMemo(() => new Map(slots.map((s, i) => [s.id, i + 1])), [slots]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return slots.filter(
      (s) =>
        (showUi || q || s.group !== "ui" || values[s.id] !== undefined) &&
        (!onlyEdited || values[s.id] !== undefined) &&
        (!q || [s.sample, base[s.id], values[s.id]].some((t) => (t ?? "").toLowerCase().includes(q))),
    );
  }, [slots, values, base, query, onlyEdited, showUi]);

  const grouped = useMemo(
    () => GROUPS.map(([key, label]) => ({ key, label, items: visible.filter((s) => (s.group ?? "content") === key) })).filter((g) => g.items.length),
    [visible],
  );

  // Chữ được bấm trên thiệp → mở nhóm chứa nó, cuộn tới và nháy sáng ô
  useEffect(() => {
    if (!activeSlot) return;
    const slot = slots.find((s) => s.id === activeSlot);
    if (!slot) return;
    if (slot.group === "ui") setShowUi(true);
    setOpen((prev) => new Set(prev).add(slot.group ?? "content"));
    const timer = setTimeout(() => {
      const row = list.current?.querySelector<HTMLElement>(`[data-slot="${activeSlot}"]`);
      row?.scrollIntoView({ block: "center", behavior: "smooth" });
      row?.classList.add("adm-flash");
      setTimeout(() => row?.classList.remove("adm-flash"), 1600);
    }, 60);
    return () => clearTimeout(timer);
  }, [activeSlot, slots]);

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const searching = Boolean(query.trim()) || onlyEdited;

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-muted">
        Chữ trên thiệp chia theo khu vực, từ trên xuống. {linked} chữ tự lấy từ tab Nội dung (tên, ngày giờ, âm lịch, địa chỉ, nhà trai/nhà
        gái) – sửa ở đó là thiệp đổi theo. Bấm một ô để xem nó nằm đâu trên thiệp; bấm chữ trên khung xem trước thì danh sách nhảy tới ô đó.
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm chữ…" className={`${input} max-w-xs`} />
        <label className="label flex cursor-pointer items-center gap-2 text-muted">
          <input type="checkbox" checked={onlyEdited} onChange={(e) => setOnlyEdited(e.target.checked)} className="size-4 accent-gold" />
          Chỉ chữ đã sửa tay ({edited})
        </label>
        <label className="label flex cursor-pointer items-center gap-2 text-muted">
          <input type="checkbox" checked={showUi} onChange={(e) => setShowUi(e.target.checked)} className="size-4 accent-gold" />
          Hiện chữ trên nút & biểu mẫu
        </label>
      </div>

      <div ref={list} className="space-y-3">
        {grouped.map((group) => {
          const expanded = searching || open.has(group.key);
          const changed = group.items.filter((s) => values[s.id] !== undefined).length;
          return (
            <section key={group.key} className="rounded-xl border border-line">
              <button
                type="button"
                onClick={() => toggle(group.key)}
                aria-expanded={expanded}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <span className="label">
                  {group.label} <span className="text-muted">· {group.items.length} chữ{changed ? ` · ${changed} đã sửa` : ""}</span>
                </span>
                <span aria-hidden className={`text-muted transition-transform ${expanded ? "rotate-180" : ""}`}>
                  ⌄
                </span>
              </button>
              {expanded && (
                <ol className="space-y-3 border-t border-line p-3">
                  {group.items.map((s) => {
                    const value = values[s.id];
                    const binding = bindings[s.id];
                    const shown = base[s.id] ?? s.sample;
                    const text = value ?? shown;
                    const n = number.get(s.id);
                    return (
                      <li key={s.id} data-slot={s.id} className="rounded-xl border border-line bg-card p-3 transition-colors">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onFocusSlot?.(s.id, true)}
                            className="label cursor-pointer text-left text-muted hover:text-gold"
                            title="Xem chỗ này trên thiệp"
                          >
                            #{n} ◎
                            {binding && value === undefined && (
                              <span className="text-gold"> · theo form: {BINDING_LABELS[binding.k ?? ""] ?? "dữ liệu thiệp"}</span>
                            )}
                            {guestSlots.includes(s.id) && " · thay bằng tên khách khi gửi link có tên"}
                          </button>
                          {value !== undefined && (
                            <button type="button" onClick={() => onChange(s.id, undefined)} className="label cursor-pointer text-muted hover:text-ink">
                              {binding ? "Theo form" : "Về chữ mẫu"}
                            </button>
                          )}
                        </div>
                        <textarea
                          value={text}
                          rows={Math.min(6, Math.max(1, text.split("\n").length, Math.ceil(text.length / 48)))}
                          maxLength={2000}
                          aria-label={`Chữ #${n}`}
                          onFocus={() => onFocusSlot?.(s.id)}
                          onChange={(e) => onChange(s.id, e.target.value === shown ? undefined : e.target.value)}
                          className={`${input} resize-y ${value !== undefined ? "border-gold/60" : ""}`}
                        />
                        {value !== undefined && shown && (
                          <p className="mt-1.5 truncate text-xs text-muted">
                            {binding ? "Theo form" : "Mẫu"}: {shown}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          );
        })}
      </div>
      {grouped.length === 0 && <p className="text-sm text-muted">Không có chữ nào khớp.</p>}
    </div>
  );
}
