"use client";

// Hiệu ứng chuyển động của thiệp: hạt rơi/bay theo lựa chọn, tim bung khi gửi thành công.
// Vị trí/thời gian các hạt tính theo công thức cố định (không random) để lần render nào cũng giống nhau.
import type { CSSProperties, ReactNode } from "react";
import type { ParticleStyle, TemplateTheme } from "@/lib/invitation";

type Kind = Exclude<ParticleStyle, "auto" | "none">;

/** "Theo mẫu" → loại hạt hợp với phong cách */
export function resolveParticle(style: ParticleStyle, theme: TemplateTheme): Kind | null {
  if (style === "none") return null;
  if (style !== "auto") return style;
  switch (theme.family) {
    case "floral":
      return "leaf";
    case "watercolor":
      return theme.flower === "leaf" || theme.flower === "dried" ? "leaf" : "petal";
    case "playful":
      return "heart";
    case "traditional":
    case "lantern":
      return "confetti";
    case "botanical":
    case "riviera":
      return "petal";
    default:
      return "sparkle";
  }
}

const HEART = "M12 21 C5 15 1 11 1 6.5 C1 3.4 3.4 1 6.4 1 C8.6 1 10.6 2.3 12 4.2 C13.4 2.3 15.4 1 17.6 1 C20.6 1 23 3.4 23 6.5 C23 11 19 15 12 21 Z";

/** Hình của từng loại hạt rơi */
const FALLING: Record<"petal" | "leaf" | "heart" | "confetti" | "snow", (i: number) => ReactNode> = {
  petal: () => (
    <svg viewBox="0 0 20 24" className="size-full">
      <path d="M10 0 C17 6 18 15 10 24 C2 15 3 6 10 0 Z" fill="var(--inv-wash1)" stroke="var(--inv-accent)" strokeWidth="0.6" opacity="0.9" />
      <path d="M10 3 V20" stroke="var(--inv-accent)" strokeWidth="0.4" opacity="0.4" />
    </svg>
  ),
  leaf: () => (
    <svg viewBox="0 0 24 12" className="size-full">
      <path d="M0 6 C6 -1 16 -1 24 6 C16 13 6 13 0 6 Z" fill="var(--inv-accent)" opacity="0.45" />
      <path d="M1 6 H22" stroke="var(--inv-accent)" strokeWidth="0.5" opacity="0.6" />
    </svg>
  ),
  heart: () => (
    <svg viewBox="0 0 24 22" className="size-full">
      <path d={HEART} fill="var(--inv-accent)" opacity="0.55" />
    </svg>
  ),
  confetti: (i) => (
    <span className="block size-full rounded-[2px]" style={{ background: i % 2 ? "var(--inv-gold)" : "var(--inv-accent)", opacity: 0.8 }} />
  ),
  snow: () => (
    <span className="block size-full rounded-full bg-white shadow-[0_0_6px_2px_rgb(255_255_255/0.7)] ring-1 ring-black/5" />
  ),
};

/** Lớp hạt (rơi / bay lên / lấp lánh / lơ lửng) phủ trên thiệp; không bắt sự kiện chuột */
export function Particles({ kind, className = "" }: { kind: Kind; className?: string }) {
  // Kim tuyến: lấp lánh tại chỗ, hơi bay lên
  if (kind === "sparkle" || kind === "firefly") {
    const firefly = kind === "firefly";
    return (
      <div aria-hidden className={`inv-particles ${className}`}>
        {Array.from({ length: firefly ? 18 : 22 }, (_, i) => {
          const size = firefly ? 6 + (i % 3) * 2 : 6 + ((i * 7) % 9);
          const style = {
            left: `${(i * 37 + 11) % 97}%`,
            top: `${(i * 53 + 7) % 95}%`,
            width: size,
            height: size,
            "--dur": `${(firefly ? 4.5 : 3) + ((i * 13) % 30) / 10}s`,
            "--delay": `${((i * 17) % 40) / 10}s`,
            "--fx": `${(i % 2 ? 1 : -1) * (14 + (i % 4) * 9)}px`,
            "--fy": `${-(18 + (i % 5) * 10)}px`,
            color: "var(--inv-gold)",
          } as CSSProperties;
          return firefly ? (
            <span key={i} className="inv-firefly" style={style} />
          ) : (
            <svg key={i} viewBox="0 0 20 20" className="inv-sparkle" style={style}>
              <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill="currentColor" />
            </svg>
          );
        })}
      </div>
    );
  }

  // Bong bóng: bay từ dưới lên
  if (kind === "bubble") {
    return (
      <div aria-hidden className={`inv-particles ${className}`}>
        {Array.from({ length: 14 }, (_, i) => {
          const size = 14 + ((i * 9) % 26);
          const style = {
            left: `${(i * 43 + 3) % 94}%`,
            width: size,
            height: size,
            "--dur": `${8 + ((i * 7) % 7)}s`,
            "--delay": `${-((i * 19) % 100) / 10}s`,
            "--sway": `${10 + (i % 3) * 10}px`,
          } as CSSProperties;
          return (
            <span key={i} className="inv-bubble" style={style}>
              <span className="block size-full rounded-full border border-white/80 bg-[radial-gradient(circle_at_30%_30%,rgb(255_255_255/0.9),color-mix(in_srgb,var(--inv-accent)_18%,transparent)_45%,transparent_70%)] shadow-[inset_0_0_6px_rgb(255_255_255/0.6)]" />
            </span>
          );
        })}
      </div>
    );
  }

  const snow = kind === "snow";
  return (
    <div aria-hidden className={`inv-particles ${className}`}>
      {Array.from({ length: snow ? 26 : 16 }, (_, i) => {
        const size = snow ? 4 + (i % 4) * 2 : kind === "confetti" ? 7 + (i % 3) * 2 : 12 + ((i * 5) % 12);
        const style = {
          left: `${(i * 41 + 5) % 96}%`,
          width: size,
          height: kind === "confetti" ? size * 1.6 : size,
          "--dur": `${(snow ? 11 : 9) + ((i * 7) % 8)}s`,
          "--delay": `${-((i * 23) % 120) / 10}s`,
          "--sway": `${16 + (i % 4) * 8}px`,
          "--spin": snow ? "0deg" : `${(i % 2 ? 1 : -1) * (240 + (i % 5) * 60)}deg`,
          opacity: snow ? 0.55 + (i % 4) * 0.12 : undefined,
        } as CSSProperties;
        return (
          <span key={i} className="inv-particle" style={style}>
            <span className="size-full">{FALLING[kind](i)}</span>
          </span>
        );
      })}
    </div>
  );
}

/** Tim bung ra quanh nút khi gửi thành công */
export function Burst() {
  return (
    <span aria-hidden className="inv-burst pointer-events-none absolute inset-0">
      {Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;
        const dist = 70 + (i % 3) * 18;
        const style = {
          "--x": `${Math.round(Math.cos(angle) * dist)}px`,
          "--y": `${Math.round(Math.sin(angle) * dist)}px`,
          "--delay": `${(i % 4) * 0.04}s`,
        } as CSSProperties;
        return (
          <span key={i} style={style} className="size-4 text-inv-accent">
            <svg viewBox="0 0 24 22" className="size-full">
              <path d={HEART} fill="currentColor" />
            </svg>
          </span>
        );
      })}
    </span>
  );
}

/** Chữ cái đầu cho con dấu sáp: "Minh Quân" + "Thu Hà" → "Q&H" (tên gọi là chữ cuối) */
export function initials(groom: string, bride: string) {
  const first = (name: string) => (name.trim().split(/\s+/).pop() ?? "").charAt(0).toUpperCase();
  return `${first(groom)}&${first(bride)}`;
}
