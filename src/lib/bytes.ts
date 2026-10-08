/** Dung lượng dễ đọc: 512 KB, 3,4 MB, 1,2 GB */
export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
  const units = ["MB", "GB"];
  let v = bytes / (1024 * 1024);
  let i = 0;
  if (v >= 1024) {
    v /= 1024;
    i = 1;
  }
  return `${v.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ${units[i]}`;
}
