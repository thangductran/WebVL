"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import { getTemplate, type InvitationView as InvitationData, type TemplateTheme, type WishView } from "@/lib/invitation";
import type { LayoutSection, TemplateLayout } from "@/lib/template/layout";
import { Particles, resolveParticle } from "./effects";
import { EventCalendar } from "./event-calendar";
import { EventCard } from "./event-card";
import { Hero, Names, SectionTitle } from "./families";
import { Opening, OPENING_TIMING, type OpenStage } from "./openings";
import { RsvpForm } from "./rsvp-form";
import { WishBook } from "./wish-book";

type Props = {
  data: InvitationData;
  /** Tên khách lấy từ link ?khach= */
  guest?: string;
  wishes?: WishView[];
  /** preview: trong trình chỉnh sửa admin – không gửi form, không phát nhạc */
  mode?: "live" | "preview";
  /** Xem trước: phát màn mở thiệp trong khung (nút "Phát lại hiệu ứng") */
  playIntro?: boolean;
  /** Template Engine: màu + thứ tự/bật-tắt section đã resolve ở server (lib/template/layout.ts). Không có = renderer cũ */
  layout?: TemplateLayout;
  /** Thư viện mẫu mới: bảng màu + phong cách cho màn mở / hạt rơi (mặc định getTemplate(data.template)) */
  theme?: TemplateTheme;
  /** Thư viện mẫu mới: nội dung thiệp do thiết kế dựng (Server Component) – thay cho các section của mẫu cũ */
  children?: ReactNode;
  /** Thư viện mẫu mới: khung nội dung (độ rộng, bóng, lớp gốc .tl-*) thay cho khung điện thoại 480px */
  stageClassName?: string;
};

const LEGACY_STAGE = "max-w-120 shadow-[0_0_80px_-30px_rgb(0_0_0/0.25)]";

/** Thứ tự section của renderer cũ – phải trùng DEFAULT_SECTIONS của schema (npm run check:templates kiểm tra) */
const LEGACY_SECTION_ORDER: LayoutSection[] = [
  { id: "hero", type: "hero" },
  { id: "invitation", type: "invitation" },
  { id: "events", type: "events" },
  { id: "album", type: "album" },
  { id: "rsvp", type: "rsvp" },
  { id: "wishes", type: "wishes" },
  { id: "footer", type: "footer" },
];

/** Toàn bộ thiệp cưới; dùng chung cho trang công khai và khung xem trước của admin. */
export function InvitationView({ data, guest = "", wishes = [], mode = "live", playIntro = false, layout, theme: themeOverride, children, stageClassName = LEGACY_STAGE }: Props) {
  const theme = themeOverride ?? getTemplate(data.template);
  const live = mode === "live";
  const legacyStyle = {
    "--inv-bg": theme.bg,
    "--inv-surface": theme.surface,
    "--inv-ink": theme.ink,
    "--inv-muted": theme.muted,
    "--inv-accent": data.accent ?? theme.accent,
    "--inv-deep": theme.deep,
    "--inv-on-deep": theme.onDeep,
    "--inv-gold": theme.gold,
    "--inv-wash1": theme.wash[0],
    "--inv-wash2": theme.wash[1],
  } as CSSProperties;
  // Engine: biến --inv-* từ TemplateDefinition.theme (toLegacyCssVars) – cùng tên biến, CSS không đổi
  const style = layout ? (layout.cssVars as CSSProperties) : legacyStyle;
  const sections = layout?.sections ?? LEGACY_SECTION_ORDER;

  const opening = data.effects.opening;
  const showIntro = opening !== "none" && (live || playIntro);
  // closed → opening (mở) → leaving (màn mở mờ đi) → open
  const [stage, setStage] = useState<OpenStage>(showIntro ? "closed" : "open");
  const particle = resolveParticle(data.effects.particle, theme);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const root = useRef<HTMLElement>(null);
  const isOpen = stage === "leaving" || stage === "open";

  // Khoá cuộn trang khi màn mở thiệp đang hiện
  useEffect(() => {
    if (!live || stage === "open") return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [live, stage]);

  // Hiện dần khi cuộn tới: đặt data-visible (React không quản lý thuộc tính này nên không bị xoá khi render lại)
  useEffect(() => {
    const el = root.current;
    if (!el || !isOpen) return;
    const targets = el.querySelectorAll<HTMLElement>("[data-reveal]:not([data-visible])");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((t) => t.setAttribute("data-visible", ""));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-visible", "");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [isOpen, data]);

  // Không có màn mở: trình duyệt chỉ cho phát nhạc sau thao tác đầu tiên của khách → phát khi chạm lần đầu
  useEffect(() => {
    if (!live || opening !== "none" || !data.musicUrl) return;
    const start = () => audio.current?.play().then(() => setPlaying(true)).catch(() => {});
    window.addEventListener("pointerdown", start, { once: true });
    return () => window.removeEventListener("pointerdown", start);
  }, [live, opening, data.musicUrl]);

  function openInvitation() {
    if (stage !== "closed" || opening === "none") return;
    setStage("opening");
    // Trình duyệt chỉ cho phát nhạc sau thao tác của người dùng → phát ngay khi chạm mở
    if (live) audio.current?.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    const t = OPENING_TIMING[opening];
    setTimeout(() => setStage("leaving"), t.leave);
    setTimeout(() => setStage("open"), t.done);
  }

  function toggleMusic() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPlaying(true)).catch(() => {});
    else {
      a.pause();
      setPlaying(false);
    }
  }

  const [first] = data.events;

  /** Một section – JSX giữ nguyên như trước; điều kiện dữ liệu (có sự kiện, có ảnh, rsvpEnabled, wishesEnabled) giữ nguyên */
  function renderSection(s: LayoutSection) {
    const heading = (eyebrow: string, title: string) => ({ eyebrow: s.heading?.eyebrow ?? eyebrow, title: s.heading?.title ?? title });
    switch (s.type) {
      case "hero":
        return <Hero data={data} theme={theme} guest={guest} />;

      case "invitation":
        return (
          <section className="px-7 py-16 text-center">
            <div data-reveal="">
              <SectionTitle family={theme.family} {...heading("Trân trọng báo tin", "Lễ thành hôn")} />
            </div>
            {data.message && (
              <p data-reveal="" style={{ "--d": "0.1s" } as CSSProperties} className="mx-auto mt-8 max-w-sm leading-relaxed whitespace-pre-line text-inv-ink/85">
                {data.message}
              </p>
            )}
            <Families data={data} />
          </section>
        );

      case "events":
        if (data.events.length === 0) return null;
        return (
          <section className="space-y-6 px-6 pb-16">
            <div data-reveal="">
              <SectionTitle family={theme.family} {...heading("Thời gian · Địa điểm", "Sự kiện cưới")} />
            </div>
            {first && (
              <div data-reveal="zoom">
                <EventCalendar event={first} />
              </div>
            )}
            {data.events.map((e, i) => (
              <div key={i} data-reveal="" style={{ "--d": `${0.08 * (i % 3)}s` } as CSSProperties}>
                <EventCard event={e} />
              </div>
            ))}
          </section>
        );

      case "album":
        if (data.photos.length === 0) return null;
        return (
          <section className="pb-16">
            <div data-reveal="" className="px-6">
              <SectionTitle family={theme.family} {...heading("Album", "Khoảnh khắc của chúng mình")} />
            </div>
            <div className="mt-8 px-2">
              <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
            </div>
          </section>
        );

      case "rsvp":
        if (!data.rsvpEnabled) return null;
        return (
          <section className="space-y-8 px-6 pb-16">
            <div data-reveal="">
              <SectionTitle family={theme.family} {...heading("RSVP", "Xác nhận tham dự")} />
            </div>
            <div data-reveal="zoom">
              <RsvpForm slug={data.slug} preview={!live} />
            </div>
          </section>
        );

      case "wishes":
        if (!data.wishesEnabled) return null;
        return (
          <section className="space-y-8 px-6 pb-16">
            <div data-reveal="">
              <SectionTitle family={theme.family} {...heading("Guestbook", "Sổ lời chúc")} />
            </div>
            <div data-reveal="zoom">
              <WishBook slug={data.slug} initial={wishes} preview={!live} />
            </div>
          </section>
        );

      case "footer":
        return (
          <footer data-reveal="" className="border-t border-inv-accent/15 px-6 py-14 text-center">
            <p className="font-display text-2xl italic text-inv-accent">{s.thanks ?? "Cảm ơn bạn!"}</p>
            <Names data={data} family={theme.family} className="mt-3 text-3xl" />
            <a href="/" className="label mt-10 inline-block text-inv-muted transition-colors hover:text-inv-accent">
              Thiệp cưới · Ngọc Xinh Studio
            </a>
          </footer>
        );
    }
  }

  return (
    <div
      style={style}
      className={`relative bg-[color-mix(in_srgb,var(--inv-accent)_9%,var(--inv-bg))] text-inv-ink ${live ? "min-h-dvh" : "min-h-full"}`}
    >
      <article
        ref={root}
        className={`inv-stage mx-auto ${stageClassName} overflow-hidden bg-inv-bg ${isOpen ? "is-open" : ""}`}
      >
        {children ??
          sections.map((s) => (
            <Fragment key={s.id}>{renderSection(s)}</Fragment>
          ))}
      </article>

      {/* Hạt rơi: trang thật phủ cả màn hình; xem trước chỉ phủ phần đầu khung điện thoại */}
      {particle && isOpen && <Particles kind={particle} className={live ? "fixed inset-0" : "absolute inset-x-0 top-0 h-190"} />}

      {showIntro && stage !== "open" && (
        <Opening style={opening} data={data} theme={theme} guest={guest} stage={stage} onOpen={openInvitation} contained={!live} />
      )}

      {live && data.musicUrl && (
        <>
          <audio ref={audio} src={data.musicUrl} loop preload="none" />
          {stage === "open" && (
            <button
              type="button"
              onClick={toggleMusic}
              aria-label={playing ? "Tắt nhạc" : "Bật nhạc"}
              aria-pressed={playing}
              className="fixed right-5 bottom-5 z-40 flex size-12 cursor-pointer items-center justify-center rounded-full bg-inv-surface shadow-lg ring-1 ring-inv-accent/25"
            >
              {playing && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-inv-accent/20" />}
              {/* Logo Ngọc Xinh – cùng nút nhạc của mẫu ZenLove (public/zl/music-logo.svg) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/zl/music-logo.svg"
                alt=""
                aria-hidden
                className={`relative size-11 rounded-full transition-opacity ${playing ? "" : "opacity-70"}`}
                style={playing ? { animation: "inv-spin 6s linear infinite" } : undefined}
              />
            </button>
          )}
        </>
      )}

      {/* Không có JavaScript: hiện toàn bộ nội dung, bỏ phong bì */}
      <noscript>
        <style>{".inv-stage [data-reveal], .inv-seq > *, .tl-rise { opacity: 1 !important; transform: none !important; } .env-overlay, .inv-leader { display: none !important; }"}</style>
      </noscript>
    </div>
  );
}

function Families({ data }: { data: InvitationData }) {
  if (!data.groomFamily && !data.brideFamily) return null;
  return (
    <div className="mt-10 grid grid-cols-2 gap-5 text-sm leading-relaxed">
      {(
        [
          ["Nhà trai", data.groomFamily, "left"],
          ["Nhà gái", data.brideFamily, "right"],
        ] as const
      ).map(([label, text, from]) => (
        <div key={label} data-reveal={from} style={{ "--d": "0.15s" } as CSSProperties}>
          <p className="label text-inv-accent">{label}</p>
          <p className="mt-3 whitespace-pre-line text-inv-ink/85">{text}</p>
        </div>
      ))}
    </div>
  );
}
