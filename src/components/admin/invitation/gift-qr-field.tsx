"use client";

import { useRef, useState } from "react";

type Side = "groom" | "bride";
type Props = {
  invitationId: string;
  side: Side;
  url: string | null;
  /** Không có quyền xoá → ẩn nút gỡ */
  canRemove?: boolean;
  onChange: (url: string | null) => void;
};

const LABEL: Record<Side, string> = { groom: "Nhà trai", bride: "Nhà gái" };

/** Tải / thay / gỡ ảnh mã QR ngân hàng của một bên (khách quét để chuyển khoản mừng cưới) */
export function GiftQrField({ invitationId, side, url, canRemove = true, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endpoint = `/api/admin/invitations/${invitationId}/qr`;

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append("side", side);
    body.append("file", file);
    try {
      const res = await fetch(endpoint, { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.ok && json.url) onChange(json.url);
      else setError(json.error ?? `Tải ảnh thất bại (${res.status})`);
    } catch {
      setError("Mất kết nối – thử lại.");
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove() {
    if (!confirm(`Gỡ mã QR ${LABEL[side].toLowerCase()}?`)) return;
    setBusy(true);
    const res = await fetch(`${endpoint}?side=${side}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) onChange(null);
    else setError("Không gỡ được ảnh.");
    setBusy(false);
  }

  return (
    <div className="flex items-start gap-4 rounded-xl border border-line bg-card p-3">
      <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh QR riêng của thiệp (/api/qr), không qua next/image
          <img src={url} alt={`Mã QR ${LABEL[side]}`} className="size-full object-contain" />
        ) : (
          <span className="px-2 text-center text-xs text-muted">Chưa có QR</span>
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <p className="label">QR {LABEL[side]}</p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="label cursor-pointer border border-line px-4 py-2 transition-colors hover:border-gold hover:text-gold has-disabled:cursor-wait has-disabled:opacity-50">
            {busy ? "Đang xử lý…" : url ? "Thay ảnh" : "Tải ảnh QR"}
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
              disabled={busy}
              className="sr-only"
              onChange={(e) => upload(e.target.files?.[0])}
            />
          </label>
          {url && canRemove && (
            <button type="button" onClick={remove} disabled={busy} className="label cursor-pointer text-red-700 hover:text-red-800">
              Gỡ
            </button>
          )}
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}
