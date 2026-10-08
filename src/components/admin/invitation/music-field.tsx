"use client";

import { useRef, useState } from "react";

/** Upload / thay / gỡ nhạc nền của thiệp */
export function MusicField({ invitationId, url, onChange }: { invitationId: string; url: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endpoint = `/api/admin/invitations/${invitationId}/music`;

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch(endpoint, { method: "POST", body });
      const json: { url?: string; error?: string } = await res.json();
      if (!res.ok || !json.url) throw new Error(json.error ?? "Upload thất bại");
      onChange(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload thất bại");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove() {
    if (!confirm("Gỡ nhạc nền?")) return;
    setBusy(true);
    await fetch(endpoint, { method: "DELETE" }).catch(() => {});
    onChange(null);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {url ? <audio controls src={url} className="w-full" /> : <p className="text-sm text-muted">Chưa có nhạc nền.</p>}
      <div className="flex flex-wrap items-center gap-5">
        <label className="label cursor-pointer border border-line px-5 py-3 transition-colors hover:border-gold hover:text-gold has-disabled:cursor-wait has-disabled:opacity-50">
          {busy ? "Đang xử lý…" : url ? "Thay nhạc" : "Chọn file nhạc"}
          <input
            ref={inputRef}
            type="file"
            accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,.mp3,.m4a"
            disabled={busy}
            className="sr-only"
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </label>
        {url && (
          <button type="button" onClick={remove} disabled={busy} className="label cursor-pointer text-red-700 hover:text-red-800">
            Gỡ nhạc
          </button>
        )}
      </div>
      <p className="text-xs text-muted">MP3 / M4A, tối đa 15MB. Nhạc phát khi khách bấm “Mở thiệp”. Chỉ dùng bản nhạc bạn có quyền sử dụng.</p>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
