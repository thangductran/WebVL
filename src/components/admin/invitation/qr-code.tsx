"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Mã QR cho một link + nút tải PNG (độ phân giải cao để in) */
export function QrCode({ url, fileName, size = 176 }: { url: string; fileName: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: "#1f1c19", light: "#ffffff" } })
      .then((data) => !cancelled && setSrc(data))
      .catch(() => !cancelled && setSrc(null));
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-xl bg-white p-2 ring-1 ring-line" style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL sinh tại chỗ */}
        {src && <img key={src} src={src} alt={`Mã QR: ${url}`} className="adm-pop h-full w-full" />}
      </div>
      {src && (
        <a href={src} download={`${fileName}.png`} className="label text-gold hover:text-ink">
          Tải QR (PNG)
        </a>
      )}
    </div>
  );
}
