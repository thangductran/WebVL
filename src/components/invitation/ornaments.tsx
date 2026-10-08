// Hoạ tiết nhỏ dùng chung cho thiệp (SVG/CSS) – vẽ riêng, không dùng hình của bên thứ ba.

export function Divider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`flex items-center justify-center gap-3 text-inv-accent ${className}`}>
      <span className="inv-line-grow h-px w-12 bg-current opacity-40" />
      <span className="size-1.5 rotate-45 bg-current" />
      <span className="inv-line-grow h-px w-12 bg-current opacity-40" />
    </div>
  );
}

/** Chữ Song Hỷ (囍) – dùng font hệ thống có chữ Hán */
export function DoubleHappiness({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block leading-none ${className}`}
      style={{ fontFamily: '"Noto Serif SC","Songti SC","SimSun","Microsoft YaHei",serif' }}
    >
      囍
    </span>
  );
}

/** Nhành lá mảnh (mẫu Hoa lá): cành cong, lá thon nhọn mọc so le hai bên */
export function Branch({ className = "" }: { className?: string }) {
  // [x, y trên cành, góc lá (độ), độ dài lá]
  const leaves = [
    [24, 94, -125, 20],
    [34, 84, 35, 22],
    [46, 72, -120, 24],
    [58, 60, 40, 24],
    [70, 48, -115, 22],
    [82, 37, 45, 20],
    [94, 26, -110, 16],
  ];
  // Lá thon nhọn hai đầu, gốc ở (0,0), dài theo trục x
  const leaf = (len: number) =>
    `M0 0 C ${len * 0.3} ${-len * 0.28}, ${len * 0.75} ${-len * 0.24}, ${len} 0 C ${len * 0.75} ${len * 0.22}, ${len * 0.3} ${len * 0.26}, 0 0 Z`;
  return (
    <svg aria-hidden viewBox="0 0 120 120" fill="none" className={className}>
      <path d="M8 114 C 34 90, 66 58, 110 10" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      {leaves.map(([x, y, angle, len], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <path d={leaf(len)} fill="currentColor" opacity={0.16 + (i % 3) * 0.06} />
          <path d={`M0 0 L ${len * 0.85} 0`} stroke="currentColor" strokeWidth="0.4" opacity="0.35" />
        </g>
      ))}
      <circle cx="104" cy="22" r="1.6" fill="currentColor" opacity="0.4" />
      <circle cx="109" cy="16" r="1.1" fill="currentColor" opacity="0.3" />
    </svg>
  );
}
