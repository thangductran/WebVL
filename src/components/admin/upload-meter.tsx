import { formatBytes } from "@/lib/bytes";

type Props = {
  /** 0–100 */
  percent: number;
  bytesPerSec: number;
  /** Số byte còn lại để ước tính thời gian */
  remainingBytes: number;
  /** Đã gửi xong, máy chủ đang xử lý */
  processing: boolean;
  /** Dòng phía trên thanh, vd. "Ảnh 3/12 · IMG_0123.jpg" */
  label?: string;
  processingText?: string;
};

function eta(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds < 60) return `còn khoảng ${Math.ceil(seconds)} giây`;
  return `còn khoảng ${Math.ceil(seconds / 60)} phút`;
}

/** Thanh tiến độ upload: phần trăm, tốc độ mạng, thời gian còn lại */
export function UploadMeter({ percent, bytesPerSec, remainingBytes, processing, label, processingText = "Đang xử lý trên máy chủ…" }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const left = bytesPerSec > 0 ? eta(remainingBytes / bytesPerSec) : null;
  return (
    <div className="w-full" aria-live="polite">
      {label && <p className="label truncate text-muted">{label}</p>}
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Tiến độ tải lên"
      >
        <div className={`h-full rounded-full bg-gold transition-[width] duration-300 ${processing ? "animate-pulse" : ""}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-xs text-muted tabular-nums">
        <span className="font-medium text-ink">{pct}%</span>
        {processing ? (
          <span>{processingText}</span>
        ) : (
          <span>
            {bytesPerSec > 0 ? `${formatBytes(bytesPerSec)}/s` : "Đang đo tốc độ…"}
            {left && ` · ${left}`}
          </span>
        )}
      </p>
    </div>
  );
}
