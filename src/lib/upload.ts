// Upload kèm tiến độ (chỉ dùng ở trình duyệt): fetch không báo tiến độ gửi lên nên dùng XMLHttpRequest.

export type UploadProgress = {
  /** Byte đã gửi / tổng byte của request */
  loaded: number;
  total: number;
  /** Tốc độ gửi trung bình vài giây gần nhất (byte/giây) */
  bytesPerSec: number;
  /** Đã gửi xong, đang chờ máy chủ xử lý (vd. tối ưu ảnh) */
  processing: boolean;
};

export type UploadResult<T> = { ok: boolean; status: number; json: T | null };

/** Cửa sổ tính tốc độ: đủ dài để số không nhảy loạn, đủ ngắn để phản ánh mạng hiện tại */
const SPEED_WINDOW_MS = 3000;

export function uploadWithProgress<T>(url: string, body: FormData, onProgress: (p: UploadProgress) => void): Promise<UploadResult<T>> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const samples: { t: number; loaded: number }[] = [];

    let last: UploadProgress = { loaded: 0, total: 0, bytesPerSec: 0, processing: false };

    xhr.upload.onprogress = (e) => {
      const t = performance.now();
      samples.push({ t, loaded: e.loaded });
      while (samples.length > 2 && t - samples[0].t > SPEED_WINDOW_MS) samples.shift();
      const first = samples[0];
      const seconds = (t - first.t) / 1000;
      const bytesPerSec = seconds > 0.05 ? (e.loaded - first.loaded) / seconds : last.bytesPerSec;
      const total = e.lengthComputable ? e.total : 0;
      last = { loaded: e.loaded, total, bytesPerSec, processing: total > 0 && e.loaded >= total };
      onProgress(last);
    };
    // Gửi xong toàn bộ – từ đây chờ máy chủ trả lời
    xhr.upload.onload = () => onProgress({ ...last, loaded: last.total || last.loaded, processing: true });

    xhr.onload = () => {
      let json: T | null = null;
      try {
        json = JSON.parse(xhr.responseText) as T;
      } catch {
        // phản hồi không phải JSON (vd. lỗi proxy) – để json = null
      }
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, json });
    };
    xhr.onerror = () => resolve({ ok: false, status: 0, json: null });
    xhr.ontimeout = xhr.onerror;

    xhr.open("POST", url);
    xhr.send(body);
  });
}
