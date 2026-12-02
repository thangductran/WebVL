// Hoạ tiết SVG vẽ riêng cho thư viện mẫu mới – chỉ currentColor / biến --inv-*, không ảnh bitmap, không tài nguyên bên thứ ba.
import { useId } from "react";

/** Monogram: hai chữ cái trong khung vuông mảnh (Atelier) */
export function Monogram({ letters, className = "" }: { letters: string; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden className={className}>
      <rect x="1" y="1" width="78" height="78" fill="none" stroke="currentColor" strokeWidth="0.75" />
      <rect x="6" y="6" width="68" height="68" fill="none" stroke="currentColor" strokeWidth="0.35" opacity="0.6" />
      <text x="40" y="49" textAnchor="middle" fontFamily="var(--font-cormorant), serif" fontStyle="italic" fontSize="26" fill="currentColor">
        {letters.split("").join(" · ")}
      </text>
    </svg>
  );
}

/** Nhánh hoa hồng: bông hồng xoắn + nụ + lá (Maison Fleur) */
export function RoseSprig({ className = "" }: { className?: string }) {
  const leaf = (x: number, y: number, r: number, s = 1) => (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0 C 8 -9, 22 -9, 30 0 C 22 9, 8 9, 0 0 Z" fill="currentColor" opacity="0.32" />
      <path d="M2 0 L 27 0" stroke="currentColor" strokeWidth="0.6" opacity="0.5" />
    </g>
  );
  return (
    <svg viewBox="0 0 160 200" aria-hidden fill="none" className={className}>
      <path d="M78 196 C 80 160, 74 120, 86 84 C 92 66, 100 56, 104 44" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      <path d="M80 150 C 64 140, 52 128, 44 110" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
      {leaf(80, 168, -150)}
      {leaf(82, 132, -30, 0.9)}
      {leaf(60, 132, -160, 0.8)}
      {leaf(90, 98, -40, 0.75)}
      {/* bông hồng: các cánh xoắn đồng tâm */}
      <g transform="translate(104 40)">
        <circle r="22" fill="currentColor" opacity="0.14" />
        {[20, 15, 10, 5].map((r, i) => (
          <path
            key={r}
            d={`M ${-r} 0 C ${-r} ${-r * 1.1}, ${r} ${-r * 1.1}, ${r} 0 C ${r} ${r * 0.9}, ${-r * 0.5} ${r}, ${-r * 0.7} ${r * 0.2}`}
            stroke="currentColor"
            strokeWidth="1"
            opacity={0.45 + i * 0.13}
            transform={`rotate(${i * 47})`}
          />
        ))}
      </g>
      {/* nụ */}
      <g transform="translate(42 106) rotate(-25)">
        <path d="M0 0 C -7 -6, -6 -18, 0 -22 C 6 -18, 7 -6, 0 0 Z" fill="currentColor" opacity="0.35" />
        <path d="M-5 -2 C -9 -8, -10 -12, -12 -14 M5 -2 C 9 -8, 10 -12, 12 -14" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />
      </g>
    </svg>
  );
}

/** Đường lượn sóng ngăn section (Maison Fleur) – lặp theo bề rộng */
export function Scallop({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className={`block h-3 w-full ${className}`}>
      <defs>
        <pattern id={`sc-${id}`} width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q 6 0, 12 6 T 24 6" fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#sc-${id})`} />
    </svg>
  );
}

/** Dải hồi văn (key pattern) – ô 24×12 lặp (Crimson Ceremony) */
export function KeyBand({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className={`block h-3 w-full ${className}`}>
      <defs>
        <pattern id={`kb-${id}`} width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M1 11 V1 H17 V8 H6 V5 H13" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="square" />
          <path d="M17 11 H23" stroke="currentColor" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#kb-${id})`} />
    </svg>
  );
}

/** Lá dương xỉ: cuống cong, lá chét so le nhỏ dần về ngọn (Verdant) */
export function FernFrond({ className = "" }: { className?: string }) {
  const leaflets = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const y = 190 - t * 170;
    const x = 40 + Math.sin(t * 1.4) * 14;
    const len = 34 * (1 - t * 0.75);
    return { x, y, len, side: i % 2 ? 1 : -1, i };
  });
  return (
    <svg viewBox="0 0 110 200" aria-hidden fill="none" className={className}>
      <path d="M40 198 C 44 150, 56 90, 60 20" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
      {leaflets.map(({ x, y, len, side, i }) => (
        <path
          key={i}
          d={`M ${x} ${y} q ${side * len * 0.5} ${-len * 0.35} ${side * len} ${-len * 0.1} q ${-side * len * 0.45} ${len * 0.2} ${-side * len} ${len * 0.1} Z`}
          fill="currentColor"
          opacity={0.22 + (i % 3) * 0.08}
        />
      ))}
    </svg>
  );
}

/** Nhánh lá ngang ngăn section (Verdant) */
export function LeafRule({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 20" aria-hidden fill="none" className={className}>
      <path d="M10 10 H190" stroke="currentColor" strokeWidth="0.75" opacity="0.5" />
      {[60, 80, 100, 120, 140].map((x, i) => (
        <path key={x} d={`M ${x} 10 q 6 ${i % 2 ? 7 : -7} 14 ${i % 2 ? 2 : -2} q -7 ${i % 2 ? -3 : 3} -14 -2 Z`} fill="currentColor" opacity="0.45" />
      ))}
    </svg>
  );
}
