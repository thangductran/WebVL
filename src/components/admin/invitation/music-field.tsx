"use client";

import { useRef, useState } from "react";
import { uploadWithProgress, type UploadProgress } from "@/lib/upload";
import { UploadMeter } from "../upload-meter";

/** Upload / thay / gỡ nhạc nền của thiệp */
export function MusicField({
  invitationId,
  url,
  onChange,
  canCreate,
  canDelete,
}: {
  invitationId: string;
  url: string | null;
  onChange: (url: string | null) => void;
  canCreate: boolean;
  canDelete: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endpoint = `/api/admin/invitations/${invitationId}/music`;

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append("file", file);
    const res = await uploadWithProgress<{ url?: string; error?: string }>(endpoint, body, setProgress);
    if (res.ok && res.json?.url) onChange(res.json.url);
    else setError(res.status === 0 ? "Mất kết nối – thử lại." : (res.json?.error ?? `Upload thất bại (${res.status})`));
    setProgress(null);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove() {
    if (!confirm("Gỡ nhạc nền?")) return;
    setBusy(true);
    setError(null);
    const res = await fetch(endpoint, { method: "DELETE" }).catch(() => null);
    if (res?.ok) onChange(null);
    else setError(res?.status === 401 ? "Bạn không có quyền gỡ nhạc." : "Gỡ nhạc thất bại – thử lại.");
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {url ? <audio controls src={url} className="w-full" /> : <p className="text-sm text-muted">Chưa có nhạc nền.</p>}
      <div className="flex flex-wrap items-center gap-5">
        {canCreate && (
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
        )}
        {url && canDelete && (
          <button type="button" onClick={remove} disabled={busy} className="label cursor-pointer text-red-700 hover:text-red-800">
            Gỡ nhạc
          </button>
        )}
      </div>
      {progress && (
        <div className="max-w-md">
          <UploadMeter
            percent={progress.total ? (progress.loaded / progress.total) * 100 : 0}
            bytesPerSec={progress.bytesPerSec}
            remainingBytes={progress.total - progress.loaded}
            processing={progress.processing}
            processingText="Đang lưu nhạc…"
          />
        </div>
      )}
      <p className="text-xs text-muted">MP3 / M4A, tối đa 15MB. Nhạc phát khi khách bấm “Mở thiệp”. Chỉ dùng bản nhạc bạn có quyền sử dụng.</p>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
