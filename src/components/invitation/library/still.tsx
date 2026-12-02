// D · Still – minimal modern. Ảnh tràn mép là chính, chữ sans mảnh cỡ lớn, số liệu mono, lưới nhãn/nội dung, chỉ đường kẻ.
import type { CSSProperties, ReactNode } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import { eventTimestamp } from "@/lib/invitation";
import { Countdown } from "../event-calendar";
import { DirectionsLink, EventMap, hasPlace } from "../event-card";
import { NameText, namesMarker } from "../families";
import { HeroPhoto } from "../hero-photo";
import { RsvpForm } from "../rsvp-form";
import { WishBook } from "../wish-book";
import type { SectionType } from "@/lib/template/schema";
import { dateParts, firstEvent, heading, sectionNumber, showRsvp, showWishes, type DesignContext, type LibraryDesign } from "./shared";

/** Hàng lưới: nhãn mono bên trái, nội dung bên phải; đường kẻ toàn bề rộng phía trên */
function Row({ ctx, type, label, children }: { ctx: DesignContext; type: SectionType; label: string; children: ReactNode }) {
  const index = sectionNumber(ctx, type);
  return (
    <section className="border-t border-inv-ink px-5 py-14 md:grid md:grid-cols-12 md:gap-8 md:px-12 md:py-20">
      <div data-reveal="" className="mb-8 font-mono text-xs tracking-wide uppercase md:col-span-3 md:mb-0">
        <span className="text-inv-muted">{index}</span>
        <span className="ml-3">{label}</span>
      </div>
      <div className="md:col-span-9">{children}</div>
    </section>
  );
}

function Hero({ data, guest }: DesignContext) {
  const date = dateParts(firstEvent(data)?.date);
  const effect = data.effects.names;
  return (
    <header className="relative md:grid md:min-h-[100svh] md:grid-cols-12">
      <div className="relative h-[100svh] md:col-span-7 md:h-auto">
        <HeroPhoto cover={data.cover} photos={data.photos} style={data.effects.hero} sizes="(min-width: 768px) 58vw, 100vw" className="h-full w-full" />
        {/* Mobile: chữ trắng đè ảnh – dải tối nhẹ ở đáy để đọc được */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/80 via-black/50 to-transparent md:hidden" />
        {date && (
          <p className="absolute top-5 right-5 font-mono text-xs text-white tabular-nums md:hidden">
            {date.day}.{date.month}.{date.year}
          </p>
        )}
      </div>
      <div className="inv-seq absolute inset-x-0 bottom-0 px-5 pb-10 text-white [text-shadow:0_1px_12px_rgb(0_0_0/0.35)] md:static md:[text-shadow:none] md:col-span-5 md:flex md:flex-col md:justify-between md:px-12 md:py-14 md:text-inv-ink">
        <p className="hidden font-mono text-xs tracking-wide uppercase md:block">
          Wedding <span className="text-inv-muted">/ {date ? `${date.day}.${date.month}.${date.year}` : "—"}</span>
        </p>
        <div>
          <h1 data-names={namesMarker(effect, "caps")} className="text-[clamp(2.5rem,11vw,6.5rem)] leading-[0.95] font-light tracking-tight lowercase">
            <span className="block">
              <NameText text={data.groomName} effect={effect} start={0} />
            </span>
            <span className="block text-[0.5em] font-normal opacity-70">+</span>
            <span className="block">
              <NameText text={data.brideName} effect={effect} start={data.groomName.length + 2} />
            </span>
          </h1>
        </div>
        <div className="mt-6 font-mono text-xs tracking-wide md:mt-0">
          <p className="uppercase opacity-80 md:text-inv-muted">Kính mời</p>
          <p className="mt-1 text-sm">{guest || "Quý khách"}</p>
        </div>
      </div>
    </header>
  );
}

export const still: LibraryDesign = {
  id: "still",
  stageClassName: "tl-still max-w-[1440px]",
  sections: {
    hero: (ctx) => <Hero {...ctx} />,

    invitation: (ctx, s) => {
      const { data } = ctx;
      const h = heading(s, { eyebrow: "Lời mời", title: "Lễ thành hôn" });
      return (
        <Row ctx={ctx} type="invitation" label={h.eyebrow}>
          <h2 data-reveal="" className="text-[clamp(1.75rem,5vw,3.25rem)] leading-tight font-light">
            {h.title}
          </h2>
          {data.message && (
            <p data-reveal="" className="mt-8 max-w-[38em] text-[1.0625rem] leading-relaxed font-light whitespace-pre-line">
              {data.message}
            </p>
          )}
          {(data.groomFamily || data.brideFamily) && (
            <dl className="mt-12 grid gap-8 sm:grid-cols-2">
              {(
                [
                  ["Nhà trai", data.groomFamily],
                  ["Nhà gái", data.brideFamily],
                ] as const
              ).map(([t, text]) => (
                <div key={t} data-reveal="">
                  <dt className="font-mono text-xs uppercase text-inv-muted">{t}</dt>
                  <dd className="mt-3 text-sm leading-relaxed whitespace-pre-line">{text}</dd>
                </div>
              ))}
            </dl>
          )}
        </Row>
      );
    },

    events: (ctx, s) => {
      const { data } = ctx;
      if (data.events.length === 0) return null;
      const h = heading(s, {
        eyebrow: "Lịch trình",
        title: "Thời gian · Địa điểm",
      });
      return (
        <Row ctx={ctx} type="events" label={h.eyebrow}>
          <h2 data-reveal="" className="text-[clamp(1.75rem,5vw,3.25rem)] leading-tight font-light">
            {h.title}
          </h2>
          <div className="mt-10">
            {data.events.map((e, i) => {
              const d = dateParts(e.date);
              return (
                <div
                  key={i}
                  data-reveal=""
                  style={{ "--d": `${0.06 * i}s` } as CSSProperties}
                  className="grid gap-4 border-t border-inv-ink/20 py-8 md:grid-cols-9 md:gap-8"
                >
                  <p className="font-mono text-3xl tabular-nums md:col-span-2">{e.time || "--:--"}</p>
                  <div className="md:col-span-4">
                    <p className="text-lg">{e.title}</p>
                    {d && (
                      <p className="mt-1 font-mono text-xs text-inv-muted tabular-nums">
                        {d.weekday} · {d.day}.{d.month}.{d.year}
                      </p>
                    )}
                    {e.lunar && <p className="mt-1 font-mono text-xs text-inv-muted">{e.lunar}</p>}
                    {e.venue && <p className="mt-4">{e.venue}</p>}
                    {e.address && <p className="mt-1 text-sm whitespace-pre-line text-inv-muted">{e.address}</p>}
                    {hasPlace(e) && (
                      <DirectionsLink
                        event={e}
                        className="mt-4 inline-block font-mono text-xs uppercase underline decoration-1 underline-offset-4 hover:opacity-60"
                      >
                        Chỉ đường ↗
                      </DirectionsLink>
                    )}
                  </div>
                  {hasPlace(e) && <EventMap event={e} className="aspect-4/3 w-full border-0 grayscale md:col-span-3" />}
                </div>
              );
            })}
          </div>
          <div data-reveal="" className="mt-6 border-t border-inv-ink/20 pt-8">
            <Countdown target={eventTimestamp(data.events[0])} className="tl-countdown max-w-md" />
          </div>
        </Row>
      );
    },

    album: (ctx, s) => {
      const { data } = ctx;
      if (data.photos.length === 0) return null;
      const h = heading(s, { eyebrow: "Ảnh", title: "Album" });
      return (
        <Row ctx={ctx} type="album" label={h.eyebrow}>
          <h2 data-reveal="" className="text-[clamp(1.75rem,5vw,3.25rem)] leading-tight font-light">
            {h.title}
          </h2>
          <div className="tl-album mt-10 -mx-5 md:mx-0">
            <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
          </div>
        </Row>
      );
    },

    rsvp: (ctx, s) => {
      if (!showRsvp(ctx)) return null;
      const h = heading(s, { eyebrow: "RSVP", title: "Xác nhận tham dự" });
      return (
        <Row ctx={ctx} type="rsvp" label={h.eyebrow}>
          <h2 data-reveal="" className="text-[clamp(1.75rem,5vw,3.25rem)] leading-tight font-light">
            {h.title}
          </h2>
          <div data-reveal="" className="mt-10 max-w-xl">
            <RsvpForm slug={ctx.data.slug} preview={ctx.formsPreview} />
          </div>
        </Row>
      );
    },

    wishes: (ctx, s) => {
      if (!showWishes(ctx)) return null;
      const h = heading(s, { eyebrow: "Guestbook", title: "Lời chúc" });
      return (
        <Row ctx={ctx} type="wishes" label={h.eyebrow}>
          <h2 data-reveal="" className="text-[clamp(1.75rem,5vw,3.25rem)] leading-tight font-light">
            {h.title}
          </h2>
          <div data-reveal="" className="mt-10 max-w-xl">
            <WishBook slug={ctx.data.slug} initial={ctx.wishes} preview={ctx.formsPreview} />
          </div>
        </Row>
      );
    },

    footer: (ctx, s) => {
      const c = s.config as { thanks?: unknown };
      const { data } = ctx;
      return (
        <footer
          data-reveal=""
          className="flex flex-col gap-6 border-t border-inv-ink px-5 py-12 font-mono text-xs uppercase md:flex-row md:justify-between md:px-12"
        >
          <p>{typeof c.thanks === "string" ? c.thanks : "Cảm ơn bạn!"}</p>
          <p className="normal-case">
            {data.groomName} + {data.brideName}
          </p>
          <a href="/" className="text-inv-muted hover:text-inv-ink">
            Ngọc Xinh Studio
          </a>
        </footer>
      );
    },
  },
};
