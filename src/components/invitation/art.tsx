// Hoạ tiết vẽ riêng cho các phong cách thiệp (SVG/CSS thuần, không dùng hình của bên thứ ba).
// Màu lấy từ biến CSS của mẫu (--inv-*) qua currentColor hoặc var().
import { useId } from "react";
import type { Flower } from "@/lib/invitation";

/* ---------------- Châu Âu cổ điển ---------------- */

/** Nền hoa văn damask: hoạ tiết đối xứng lặp lại */
export function Damask({ className = "", opacity = 0.14 }: { className?: string; opacity?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}>
      <defs>
        <pattern id={`dm-${id}`} width="84" height="110" patternUnits="userSpaceOnUse">
          <g fill="currentColor" opacity={opacity}>
            <g id={`dmh-${id}`}>
              <path d="M42 6 C36 16 27 21 23 33 C20 43 27 52 35 50 C29 46 29 38 35 34 C39 31 42 26 42 21 Z" />
              <path d="M42 56 C31 58 21 66 23 78 C25 88 35 93 42 100 C37 91 31 84 33 76 C35 68 39 64 42 62 Z" />
              <path d="M30 56 C24 54 20 58 22 63 C25 60 28 59 30 56 Z" />
              <circle cx="16" cy="44" r="2.4" />
              <circle cx="12" cy="86" r="1.8" />
            </g>
            <use href={`#dmh-${id}`} transform="matrix(-1 0 0 1 84 0)" />
            <path d="M0 0 C4 6 4 10 0 14 C-4 10 -4 6 0 0 Z" transform="translate(0 48)" />
            <path d="M0 0 C4 6 4 10 0 14 C-4 10 -4 6 0 0 Z" transform="translate(84 48)" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#dm-${id})`} />
    </svg>
  );
}

/** Một góc khung uốn lượn (60×60), xoay cho 4 góc */
function CornerFlourish({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeLinecap="round" className={className}>
      <path d="M3 57 V22 C3 11 11 3 22 3 H57" strokeWidth="1.4" />
      <path d="M9 50 V25 C9 16 16 9 25 9 H50" strokeWidth="0.8" />
      <path d="M22 3 C22 13 13 22 3 22" strokeWidth="0.9" />
      <path d="M16 16 C21 9 30 9 34 14 C27 14 21 16 16 16 Z" fill="currentColor" stroke="none" />
      <path d="M16 16 C9 21 9 30 14 34 C14 27 16 21 16 16 Z" fill="currentColor" stroke="none" />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Khung vàng: viền đôi + 4 góc uốn lượn, phủ lên phần tử cha (relative) */
export function OrnateFrame({ inset = 12, className = "" }: { inset?: number; className?: string }) {
  const pos = { top: inset, left: inset, right: inset, bottom: inset };
  return (
    <span aria-hidden className={`pointer-events-none absolute ${className}`} style={pos}>
      <span className="absolute inset-0 border border-current opacity-70" />
      <span className="absolute inset-[6px] border border-current opacity-35" />
      <CornerFlourish className="absolute -top-[3px] -left-[3px] size-14" />
      <CornerFlourish className="absolute -top-[3px] -right-[3px] size-14 -scale-x-100" />
      <CornerFlourish className="absolute -bottom-[3px] -left-[3px] size-14 -scale-y-100" />
      <CornerFlourish className="absolute -right-[3px] -bottom-[3px] size-14 -scale-100" />
    </span>
  );
}

/* ---------------- Men sứ ---------------- */

/** Vòng hoa văn men sứ: cánh hoa lặp quanh vòng tròn + chấm + vòng chỉ */
export function PorcelainRing({ className = "" }: { className?: string }) {
  const petals = Array.from({ length: 28 }, (_, i) => (i * 360) / 28);
  const dots = Array.from({ length: 56 }, (_, i) => (i * 360) / 56);
  return (
    <svg aria-hidden viewBox="0 0 300 300" fill="none" className={className}>
      <circle cx="150" cy="150" r="146" stroke="currentColor" strokeWidth="2" />
      <circle cx="150" cy="150" r="140" stroke="currentColor" strokeWidth="0.8" />
      {petals.map((a) => (
        <g key={a} transform={`rotate(${a} 150 150)`}>
          <path d="M150 12 C157 19 157 28 150 34 C143 28 143 19 150 12 Z" fill="currentColor" opacity="0.85" />
          <path d="M150 34 V40" stroke="currentColor" strokeWidth="0.8" />
        </g>
      ))}
      {dots.map((a) => (
        <circle key={a} cx="150" cy="105" r="1.3" transform={`rotate(${a} 150 150) translate(0 -61)`} fill="currentColor" />
      ))}
      <circle cx="150" cy="150" r="114" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/** Dải sóng mây men sứ (ngăn cách các phần) */
export function WaveBand({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className={`h-4 w-full ${className}`}>
      <defs>
        <pattern id={`wv-${id}`} width="32" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 8 C4 1 12 1 16 8 C20 15 28 15 32 8" stroke="currentColor" strokeWidth="1.2" fill="none" />
          <circle cx="16" cy="3" r="1.2" fill="currentColor" />
          <circle cx="0" cy="13" r="1.2" fill="currentColor" />
          <circle cx="32" cy="13" r="1.2" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#wv-${id})`} />
    </svg>
  );
}

/* ---------------- Hoàng gia ---------------- */

/** Huy hiệu trang trí: hình thoi giữa + hai cuộn đối xứng */
export function Crest({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 40" fill="none" stroke="currentColor" strokeLinecap="round" className={className}>
      <path d="M60 6 L68 20 L60 34 L52 20 Z" fill="currentColor" stroke="none" />
      <path d="M60 12 L64 20 L60 28 L56 20 Z" fill="var(--inv-deep, #000)" stroke="none" opacity="0.35" />
      {[1, -1].map((dir) => (
        <g key={dir} transform={dir === -1 ? "matrix(-1 0 0 1 120 0)" : undefined}>
          <path d="M72 20 C84 8 98 10 100 20 C98 28 88 28 86 22 C85 18 90 16 92 19" strokeWidth="1.3" />
          <path d="M100 20 H116" strokeWidth="1" />
          <circle cx="116" cy="20" r="1.8" fill="currentColor" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

/* ---------------- Màu nước ---------------- */

/** Vệt màu nước loang (radial gradient + blur) */
export function WatercolorWash({ className = "", color = "var(--inv-wash1)" }: { className?: string; color?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute rounded-full blur-2xl ${className}`}
      style={{ background: `radial-gradient(circle at 40% 40%, ${color} 0%, transparent 68%)` }}
    />
  );
}

function Sunflower({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: 18 }, (_, i) => (
        <path
          key={i}
          d={`M0 ${-r * 0.4} C${r * 0.22} ${-r * 0.7} ${r * 0.12} ${-r} 0 ${-r} C${-r * 0.12} ${-r} ${-r * 0.22} ${-r * 0.7} 0 ${-r * 0.4} Z`}
          transform={`rotate(${i * 20})`}
          fill="var(--inv-wash1)"
          stroke="currentColor"
          strokeWidth="0.4"
          opacity="0.95"
        />
      ))}
      <circle r={r * 0.42} fill="currentColor" opacity="0.85" />
      {Array.from({ length: 10 }, (_, i) => (
        <circle key={i} cx={Math.cos(i) * r * 0.22} cy={Math.sin(i * 1.7) * r * 0.22} r="1.2" fill="var(--inv-wash1)" opacity="0.7" />
      ))}
    </g>
  );
}

function Blossom({ x, y, r, rot = 0 }: { x: number; y: number; r: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      {Array.from({ length: 5 }, (_, i) => (
        <path
          key={i}
          d={`M0 0 C${r * 0.55} ${-r * 0.35} ${r * 0.45} ${-r} ${r * 0.12} ${-r} L0 ${-r * 0.82} L${-r * 0.12} ${-r} C${-r * 0.45} ${-r} ${-r * 0.55} ${-r * 0.35} 0 0 Z`}
          transform={`rotate(${i * 72})`}
          fill="var(--inv-wash1)"
          stroke="currentColor"
          strokeWidth="0.35"
        />
      ))}
      <circle r={r * 0.16} fill="currentColor" opacity="0.8" />
    </g>
  );
}

function Rose({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="currentColor" strokeWidth="0.6" fill="var(--inv-wash1)">
      <circle r={r} opacity="0.9" />
      <path d={`M${-r * 0.6} 0 C${-r * 0.6} ${-r * 0.7} ${r * 0.6} ${-r * 0.7} ${r * 0.6} 0`} fill="none" />
      <path d={`M${-r * 0.4} ${r * 0.1} C${-r * 0.3} ${-r * 0.4} ${r * 0.35} ${-r * 0.4} ${r * 0.35} ${r * 0.05} C${r * 0.3} ${r * 0.4} ${-r * 0.2} ${r * 0.35} ${-r * 0.15} 0`} fill="none" />
      <path d={`M${-r * 0.75} ${r * 0.3} C${-r * 0.5} ${r * 0.85} ${r * 0.5} ${r * 0.85} ${r * 0.75} ${r * 0.3}`} fill="none" />
    </g>
  );
}

function Leaf({ x, y, len, rot }: { x: number; y: number; len: number; rot: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${rot})`}
      d={`M0 0 C${len * 0.3} ${-len * 0.3} ${len * 0.75} ${-len * 0.26} ${len} 0 C${len * 0.75} ${len * 0.24} ${len * 0.3} ${len * 0.28} 0 0 Z`}
      fill="var(--inv-wash2)"
      stroke="currentColor"
      strokeWidth="0.4"
    />
  );
}

/** Cụm hoa vẽ tay cho phong cách Màu nước */
export function FlowerCluster({ flower, className = "" }: { flower: Flower; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 160" fill="none" className={className}>
      {flower === "sunflower" && (
        <>
          <path d="M30 150 C50 120 62 100 78 70" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
          <Leaf x={52} y={118} len={30} rot={-150} />
          <Leaf x={62} y={102} len={26} rot={-20} />
          <Sunflower x={80} y={62} r={34} />
          <Sunflower x={128} y={104} r={20} />
        </>
      )}
      {flower === "sakura" && (
        <>
          <path d="M6 150 C40 120 70 96 150 40" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
          <path d="M70 96 C78 80 92 72 104 70" stroke="currentColor" strokeWidth="1" opacity="0.5" />
          <Blossom x={58} y={104} r={15} rot={10} />
          <Blossom x={96} y={72} r={18} rot={-15} />
          <Blossom x={130} y={52} r={12} rot={30} />
          <Blossom x={36} y={128} r={10} />
          <circle cx="114" cy="62" r="3" fill="var(--inv-wash1)" stroke="currentColor" strokeWidth="0.4" />
        </>
      )}
      {flower === "dried" && (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`rotate(${-28 + i * 16} 80 150)`}>
              <path d="M80 150 C80 110 82 70 84 30" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
              {Array.from({ length: 14 }, (_, k) => (
                <path key={k} d={`M${83 - k * 0.1} ${34 + k * 4} l ${k % 2 ? 10 : -10} ${-6}`} stroke="var(--inv-wash1)" strokeWidth="2.2" strokeLinecap="round" />
              ))}
            </g>
          ))}
          <circle cx="44" cy="70" r="7" fill="var(--inv-wash2)" stroke="currentColor" strokeWidth="0.4" />
          <circle cx="122" cy="80" r="6" fill="var(--inv-wash2)" stroke="currentColor" strokeWidth="0.4" />
          <path d="M44 77 C50 110 66 136 80 150 M122 86 C112 116 96 138 80 150" stroke="currentColor" strokeWidth="0.7" opacity="0.5" />
        </>
      )}
      {flower === "leaf" && (
        <>
          <path d="M20 150 C50 110 90 70 140 20" stroke="currentColor" strokeWidth="1.1" opacity="0.6" />
          {[
            [40, 124, -130], [52, 110, 40], [66, 96, -125], [80, 82, 45], [94, 68, -120], [108, 54, 50], [122, 40, -115],
          ].map(([x, y, r], i) => (
            <Leaf key={i} x={x} y={y} len={24 - i} rot={r} />
          ))}
        </>
      )}
      {flower === "rose" && (
        <>
          <path d="M20 150 C40 120 60 100 92 74" stroke="currentColor" strokeWidth="1" opacity="0.55" />
          <Leaf x={46} y={120} len={28} rot={-140} />
          <Leaf x={58} y={106} len={24} rot={-30} />
          <Leaf x={112} y={70} len={22} rot={20} />
          <Rose x={92} y={66} r={22} />
          <Rose x={128} y={100} r={13} />
          <Rose x={62} y={84} r={10} />
        </>
      )}
    </svg>
  );
}

/* ---------------- Giấy xưa ---------------- */

/** Vân giấy (nhiễu SVG) phủ lên nền */
export function PaperGrain({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}>
      <filter id={`pg-${id}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.15  0 0 0 0.09 0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#pg-${id})`} />
    </svg>
  );
}

/** Tem tròn có chữ chạy vòng */
export function Stamp({ text, center, className = "" }: { text: string; center: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={className}>
      <defs>
        <path id={`st-${id}`} d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
      </defs>
      <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <text fill="currentColor" fontSize="10" letterSpacing="3" fontFamily="var(--font-be-vietnam), sans-serif">
        <textPath href={`#st-${id}`}>{text}</textPath>
      </text>
      <text x="60" y="66" textAnchor="middle" fill="currentColor" fontSize="15" fontFamily="var(--font-cormorant), serif">
        {center}
      </text>
    </svg>
  );
}

/** Miếng băng keo giấy dán ảnh */
export function Tape({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`absolute h-6 w-20 bg-[#e9dcc0]/80 shadow-sm ${className}`} />;
}

/* ---------------- Dễ thương ---------------- */

export function Heart({ className = "", filled = true }: { className?: string; filled?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 22" className={className}>
      <path
        d="M12 21 C5 15 1 11 1 6.5 C1 3.4 3.4 1 6.4 1 C8.6 1 10.6 2.3 12 4.2 C13.4 2.3 15.4 1 17.6 1 C20.6 1 23 3.4 23 6.5 C23 11 19 15 12 21 Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.4}
      />
    </svg>
  );
}

/** Tim + chấm hoa giấy rải ngẫu nhiên (vị trí cố định để server/client giống nhau) */
export function Confetti({ className = "" }: { className?: string }) {
  const bits = [
    [8, 10, 14, 1], [86, 6, 10, 0], [20, 30, 6, 2], [92, 34, 16, 1], [4, 62, 10, 0], [80, 70, 7, 2],
    [14, 86, 12, 1], [70, 90, 9, 0], [50, 4, 6, 2], [38, 94, 8, 2],
  ];
  return (
    <span aria-hidden className={`pointer-events-none absolute inset-0 ${className}`}>
      {bits.map(([x, y, s, kind], i) =>
        kind === 2 ? (
          <span key={i} className="absolute rounded-full bg-(--inv-wash1)" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s }} />
        ) : (
          <span key={i} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s }}>
            <Heart filled={kind === 1} className="block size-full text-inv-accent/55" />
          </span>
        ),
      )}
    </span>
  );
}

/* ---------------- Hoa cỏ xanh ---------------- */

/** Bông hoa dại nhiều cánh mảnh (nhìn từ trên) */
function Wildflower({ r }: { r: number }) {
  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => (
        <ellipse key={i} cx="0" cy={-r * 0.55} rx={r * 0.18} ry={r * 0.5} transform={`rotate(${i * 36})`} fill="currentColor" opacity="0.5" />
      ))}
      <circle r={r * 0.22} fill="currentColor" />
      {Array.from({ length: 6 }, (_, i) => (
        <circle key={i} cx={Math.cos(i * 1.05) * r * 0.36} cy={Math.sin(i * 1.05) * r * 0.36} r={r * 0.05} fill="currentColor" opacity="0.8" />
      ))}
    </g>
  );
}

/** Nụ hoa hình chuông nhỏ */
function Bud({ r }: { r: number }) {
  return <path d={`M0 0 C ${-r} ${-r * 0.4}, ${-r * 0.7} ${-r * 1.6}, 0 ${-r * 1.9} C ${r * 0.7} ${-r * 1.6}, ${r} ${-r * 0.4}, 0 0 Z`} fill="currentColor" opacity="0.45" />;
}

/**
 * Cụm hoa dại: mỗi nhành (cuống + hoa) là một nhóm đung đưa quanh gốc,
 * hoa nở dần khi thiệp mở (CSS .inv-bloom / .inv-stem trong globals.css).
 */
export function Wildflowers({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  // [gốc x, ngọn x, ngọn y, bán kính hoa, nụ?]
  const stems: [number, number, number, number, boolean][] = [
    [18, 10, 40, 9, false],
    [30, 38, 22, 11, false],
    [44, 56, 50, 7, true],
    [60, 70, 16, 12, false],
    [78, 86, 44, 8, false],
    [92, 104, 26, 10, false],
    [108, 118, 54, 6, true],
    [124, 134, 20, 11, false],
    [140, 150, 46, 8, false],
    [156, 170, 30, 10, false],
    [172, 186, 52, 6, true],
  ];
  return (
    <svg aria-hidden viewBox="0 0 200 110" fill="none" className={`inv-bloom ${flip ? "-scale-y-100" : ""} ${className}`}>
      {stems.map(([bx, tx, ty, r, bud], i) => (
        <g key={i} className="inv-stem" style={{ "--i": i } as React.CSSProperties}>
          <path d={`M${bx} 110 C ${bx} 80, ${tx} ${ty + 30}, ${tx} ${ty}`} stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" opacity="0.6" />
          <path
            d={`M${(bx + tx) / 2} ${(110 + ty) / 2 + 8} q ${i % 2 ? 9 : -9} -4 ${i % 2 ? 13 : -13} -12`}
            stroke="currentColor"
            strokeWidth="0.6"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Vị trí ở nhóm ngoài – CSS transform của hiệu ứng nở sẽ ghi đè thuộc tính transform nếu đặt chung */}
          <g transform={`translate(${tx} ${ty})`}>
            <g className="inv-flower">{bud ? <Bud r={r} /> : <Wildflower r={r} />}</g>
          </g>
        </g>
      ))}
    </svg>
  );
}

/* ---------------- Điện ảnh ---------------- */

/** Dải phim dọc có lỗ răng cưa, chạy chậm liên tục */
export function FilmStrip({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`inv-film pointer-events-none absolute top-0 bottom-0 w-6 overflow-hidden bg-black/55 ${className}`}>
      <span />
    </div>
  );
}

/** Đếm ngược đầu cuộn phim 3-2-1 phủ lên ảnh, kim quét một vòng mỗi số rồi mờ đi để lộ ảnh */
export function FilmLeader() {
  return (
    <div aria-hidden className="inv-leader pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1a1816] text-[#e9e2d3]">
      <span className="absolute inset-x-0 top-1/2 h-px bg-current opacity-30" />
      <span className="absolute inset-y-0 left-1/2 w-px bg-current opacity-30" />
      <span className="absolute aspect-square w-[62%] rounded-full border border-current opacity-50" />
      <span className="absolute aspect-square w-[48%] rounded-full border border-current opacity-30" />
      <span className="inv-leader-hand absolute top-0 left-1/2 h-1/2 w-px origin-bottom bg-current" />
      {["3", "2", "1"].map((n, i) => (
        <span key={n} className="inv-leader-num absolute font-display text-7xl lining-nums" style={{ "--n": i } as React.CSSProperties}>
          {n}
        </span>
      ))}
    </div>
  );
}

/** Vé xem phim: phần chính + cuống vé, ngăn bằng đường xé có hai khía tròn */
export function Ticket({ children, stub, className = "" }: { children: React.ReactNode; stub: React.ReactNode; className?: string }) {
  return (
    <div className={`relative mx-auto flex w-full max-w-72 items-stretch rounded-md border border-(--inv-gold)/60 text-left ${className}`}>
      <div className="flex-1 px-4 py-3">{children}</div>
      <div className="relative w-20 border-l border-dashed border-(--inv-gold)/60 px-2 py-3 text-center">
        <span aria-hidden className="absolute -top-2 -left-2 size-4 rounded-full bg-(--inv-deep)" />
        <span aria-hidden className="absolute -bottom-2 -left-2 size-4 rounded-full bg-(--inv-deep)" />
        {stub}
      </div>
    </div>
  );
}

/* ---------------- Song hỷ đèn lồng ---------------- */

/** Đèn lồng treo: dây, chóp, thân bầu có nan, tua rua – đung đưa quanh điểm treo */
export function Lantern({ className = "", delay = 0 }: { className?: string; delay?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 110" className={`inv-swing ${className}`} style={{ animationDelay: `${delay}s` }}>
      <path d="M20 0 V22" stroke="var(--inv-gold)" strokeWidth="1" />
      <rect x="12" y="22" width="16" height="6" rx="1.5" fill="var(--inv-gold)" />
      <ellipse cx="20" cy="50" rx="18" ry="23" fill="color-mix(in srgb, var(--inv-deep) 45%, #ff5a3c)" />
      <ellipse cx="20" cy="50" rx="18" ry="23" fill="none" stroke="var(--inv-gold)" strokeWidth="0.8" opacity="0.7" />
      {[-11, -5.5, 0, 5.5, 11].map((dx) => (
        <path key={dx} d={`M20 27 Q ${20 + dx * 1.7} 50 20 73`} fill="none" stroke="var(--inv-gold)" strokeWidth="0.6" opacity="0.55" />
      ))}
      <ellipse cx="14" cy="42" rx="4" ry="9" fill="#fff" opacity="0.12" />
      <rect x="12" y="72" width="16" height="6" rx="1.5" fill="var(--inv-gold)" />
      {[15, 18, 20, 22, 25].map((x) => (
        <path key={x} d={`M20 78 L ${x} 104`} stroke="var(--inv-gold)" strokeWidth="0.8" opacity="0.85" />
      ))}
    </svg>
  );
}

/** Mây lành: các vòng cung chồng nhau với đuôi xoắn */
export function AuspiciousCloud({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 50" fill="none" className={className}>
      <path
        d="M6 42 H114 M14 42 a12 12 0 0 1 18 -14 a16 16 0 0 1 30 -4 a13 13 0 0 1 24 6 a10 10 0 0 1 16 12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M44 30 a6 6 0 1 1 8 6 a3 3 0 1 1 -3 -4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M74 32 a5 5 0 1 0 -7 5 a2.5 2.5 0 1 0 3 -3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

/** Vòng mây/chấm tròn quay chậm quanh chữ Song Hỷ */
export function CloudRing({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" fill="none" className={`inv-spin-slow ${className}`}>
      <circle cx="50" cy="50" r="46" stroke="currentColor" strokeWidth="0.8" strokeDasharray="1 5" strokeLinecap="round" />
      <circle cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="0.6" opacity="0.6" />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 45} 50 50)`}
          d="M50 4 a4 4 0 1 1 4 4 a2 2 0 1 1 -2 -2"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/* ---------------- Địa Trung Hải ---------------- */

/** Dải gạch men: ô vuông hoạ tiết hoa bốn cánh lặp lại */
export function TileBand({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className={`block h-9 w-full ${className}`}>
      <defs>
        <pattern id={`tile-${id}`} width="36" height="36" patternUnits="userSpaceOnUse">
          <rect width="36" height="36" fill="var(--inv-surface)" />
          <rect x="0.5" y="0.5" width="35" height="35" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.5" />
          <path d="M18 4 C 24 12, 24 12, 32 18 C 24 24, 24 24, 18 32 C 12 24, 12 24, 4 18 C 12 12, 12 12, 18 4 Z" fill="currentColor" opacity="0.85" />
          <circle cx="18" cy="18" r="3.4" fill="var(--inv-surface)" />
          <circle cx="18" cy="18" r="1.6" fill="var(--inv-gold)" />
          {[
            [0, 0],
            [36, 0],
            [0, 36],
            [36, 36],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="currentColor" opacity="0.55" />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#tile-${id})`} />
    </svg>
  );
}

/** Mái hiên kẻ sọc mép lượn sóng – lay nhẹ như có gió biển */
export function Awning({ className = "" }: { className?: string }) {
  const stripes = 12;
  return (
    <svg aria-hidden viewBox="0 0 240 46" preserveAspectRatio="none" className={`inv-awning block w-full ${className}`}>
      {Array.from({ length: stripes }, (_, i) => {
        const w = 240 / stripes;
        const x = i * w;
        return (
          <path
            key={i}
            d={`M${x} 0 H${x + w} V30 a${w / 2} ${w / 2.4} 0 0 1 ${-w} 0 Z`}
            fill={i % 2 ? "var(--inv-surface)" : "currentColor"}
            stroke="currentColor"
            strokeWidth="0.5"
          />
        );
      })}
    </svg>
  );
}

/** Cành chanh: lá thon và hai quả chanh */
export function LemonSprig({ className = "" }: { className?: string }) {
  const leaf = "M0 0 C 6 -6, 16 -6, 22 0 C 16 6, 6 6, 0 0 Z";
  return (
    <svg aria-hidden viewBox="0 0 80 80" className={className}>
      <path d="M4 76 C 22 58, 40 40, 70 8" stroke="#5f7d3a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {[
        [20, 60, -40],
        [30, 50, 60],
        [44, 36, -50],
        [56, 22, 50],
      ].map(([x, y, r], i) => (
        <path key={i} d={leaf} transform={`translate(${x} ${y}) rotate(${r})`} fill="#6f8f3a" opacity="0.9" />
      ))}
      <ellipse cx="40" cy="58" rx="9" ry="7" transform="rotate(-25 40 58)" fill="var(--inv-gold)" />
      <ellipse cx="56" cy="44" rx="8" ry="6.4" transform="rotate(-25 56 44)" fill="var(--inv-gold)" />
      <ellipse cx="37" cy="55" rx="2.4" ry="1.4" transform="rotate(-25 37 55)" fill="#fff" opacity="0.5" />
    </svg>
  );
}
