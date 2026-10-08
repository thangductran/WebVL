"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import {
  dotDate,
  getTemplate,
  mapsEmbedUrl,
  mapsSearchUrl,
  weekdayName,
  type InvitationEvent,
  type InvitationView as InvitationData,
  type WishView,
} from "@/lib/invitation";
import { Particles, resolveParticle } from "./effects";
import { EventCalendar } from "./event-calendar";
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
};

/** Toàn bộ thiệp cưới; dùng chung cho trang công khai và khung xem trước của admin. */
export function InvitationView({ data, guest = "", wishes = [], mode = "live", playIntro = false }: Props) {
  const theme = getTemplate(data.template);
  const live = mode === "live";
  const style = {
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

  return (
    <div
      style={style}
      className={`relative bg-[color-mix(in_srgb,var(--inv-accent)_9%,var(--inv-bg))] text-inv-ink ${live ? "min-h-dvh" : "min-h-full"}`}
    >
      <article
        ref={root}
        className={`inv-stage mx-auto max-w-120 overflow-hidden bg-inv-bg shadow-[0_0_80px_-30px_rgb(0_0_0/0.25)] ${isOpen ? "is-open" : ""}`}
      >
        <Hero data={data} theme={theme} guest={guest} />

        <section className="px-7 py-16 text-center">
          <div data-reveal="">
            <SectionTitle family={theme.family} eyebrow="Trân trọng báo tin" title="Lễ thành hôn" />
          </div>
          {data.message && (
            <p data-reveal="" style={{ "--d": "0.1s" } as CSSProperties} className="mx-auto mt-8 max-w-sm leading-relaxed whitespace-pre-line text-inv-ink/85">
              {data.message}
            </p>
          )}
          <Families data={data} />
        </section>

        {data.events.length > 0 && (
          <section className="space-y-6 px-6 pb-16">
            <div data-reveal="">
              <SectionTitle family={theme.family} eyebrow="Thời gian · Địa điểm" title="Sự kiện cưới" />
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
        )}

        {data.photos.length > 0 && (
          <section className="pb-16">
            <div data-reveal="" className="px-6">
              <SectionTitle family={theme.family} eyebrow="Album" title="Khoảnh khắc của chúng mình" />
            </div>
            <div className="mt-8 px-2">
              <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
            </div>
          </section>
        )}

        {data.rsvpEnabled && (
          <section className="space-y-8 px-6 pb-16">
            <div data-reveal="">
              <SectionTitle family={theme.family} eyebrow="RSVP" title="Xác nhận tham dự" />
            </div>
            <div data-reveal="zoom">
              <RsvpForm slug={data.slug} preview={!live} />
            </div>
          </section>
        )}

        {data.wishesEnabled && (
          <section className="space-y-8 px-6 pb-16">
            <div data-reveal="">
              <SectionTitle family={theme.family} eyebrow="Guestbook" title="Sổ lời chúc" />
            </div>
            <div data-reveal="zoom">
              <WishBook slug={data.slug} initial={wishes} preview={!live} />
            </div>
          </section>
        )}

        <footer data-reveal="" className="border-t border-inv-accent/15 px-6 py-14 text-center">
          <p className="font-display text-2xl italic text-inv-accent">Cảm ơn bạn!</p>
          <Names data={data} family={theme.family} className="mt-3 text-3xl" />
          <a href="/" className="label mt-10 inline-block text-inv-muted transition-colors hover:text-inv-accent">
            Thiệp cưới · Ngọc Xinh Studio
          </a>
        </footer>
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
              className="fixed right-5 bottom-5 z-40 flex size-12 cursor-pointer items-center justify-center rounded-full bg-inv-surface text-inv-accent shadow-lg ring-1 ring-inv-accent/25"
            >
              {playing && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-inv-accent/20" />}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden
                className="relative size-6"
                style={playing ? { animation: "inv-spin 4s linear infinite" } : undefined}
              >
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.3" />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" />
                {!playing && <path d="M5 5l14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
              </svg>
            </button>
          )}
        </>
      )}

      {/* Không có JavaScript: hiện toàn bộ nội dung, bỏ phong bì */}
      <noscript>
        <style>{".inv-stage [data-reveal], .inv-seq > * { opacity: 1 !important; transform: none !important; } .env-overlay, .inv-leader { display: none !important; }"}</style>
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

function EventCard({ event: e }: { event: InvitationEvent }) {
  const place = Boolean(e.venue || e.address);
  return (
    <div className="rounded-2xl bg-inv-surface p-6 text-center ring-1 ring-inv-accent/15">
      <p className="label text-inv-accent">{e.title}</p>
      {e.time && <p className="mt-4 font-display text-5xl leading-none lining-nums">{e.time}</p>}
      <p className="mt-3 text-sm">
        {weekdayName(e.date)}, {dotDate(e.date).replace(/ \. /g, "/")}
      </p>
      {e.lunar && <p className="mt-1 font-display text-lg italic text-inv-muted">{e.lunar}</p>}
      {place && (
        <>
          <div className="inv-line-grow mx-auto my-5 h-px w-12 bg-inv-accent/30" />
          {e.venue && <p className="font-display text-xl">{e.venue}</p>}
          {e.address && <p className="mt-1 text-sm whitespace-pre-line text-inv-muted">{e.address}</p>}
          <a
            href={mapsSearchUrl(e)}
            target="_blank"
            rel="noopener noreferrer"
            className="label mt-5 inline-flex items-center gap-2 rounded-full border border-inv-accent/40 px-5 py-2.5 text-inv-accent transition-colors hover:bg-inv-accent hover:text-inv-surface"
          >
            Chỉ đường
          </a>
          <iframe
            title={`Bản đồ ${e.venue || e.address}`}
            src={mapsEmbedUrl(e)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="mt-5 aspect-4/3 w-full rounded-xl border-0 bg-inv-bg"
          />
        </>
      )}
    </div>
  );
}
