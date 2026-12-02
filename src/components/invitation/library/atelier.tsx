// A · Atelier – luxury editorial. Lưới 12 cột lệch trục, tên khổng lồ chữ nghiêng, ảnh lớn khung lệch, chỉ số "N° 0x".
import type { CSSProperties, ReactNode } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import { eventTimestamp } from "@/lib/invitation";
import { Countdown } from "../event-calendar";
import { DirectionsLink, EventMap, hasPlace } from "../event-card";
import { NameText, namesMarker } from "../families";
import { HeroPhoto } from "../hero-photo";
import { RsvpForm } from "../rsvp-form";
import { WishBook } from "../wish-book";
import { Monogram } from "./ornaments";
import type { SectionType } from "@/lib/template/schema";
import { dateParts, firstEvent, heading, monogram, sectionNumber, showRsvp, showWishes, type DesignContext, type LibraryDesign } from "./shared";

const label = "tl-label";

function Chapter({
  ctx,
  type,
  eyebrow,
  title,
  children,
  className = "",
}: {
  ctx: DesignContext;
  type: SectionType;
  eyebrow: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`px-6 py-20 md:px-16 md:py-32 ${className || "md:col-span-2"}`}>
      <div data-reveal="" className="flex items-center gap-4">
        <span className={`${label} text-inv-accent`}>N° {sectionNumber(ctx, type)}</span>
        <span className="inv-line-grow h-px flex-1 origin-left bg-inv-ink/20" />
        <span className={`${label} text-inv-muted`}>{eyebrow}</span>
      </div>
      <h2
        data-reveal=""
        style={{ "--d": "0.08s" } as CSSProperties}
        className="mt-8 max-w-[14ch] font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.02] font-light italic"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function Hero({ data, guest }: DesignContext) {
  const date = dateParts(firstEvent(data)?.date);
  const effect = data.effects.names;
  return (
    <header className="relative md:col-span-2 md:grid md:min-h-[100svh] md:grid-cols-12 md:items-end md:gap-10 md:px-16 md:pt-24 md:pb-20">
      <div className="relative md:order-2 md:col-span-7 md:self-stretch">
        <span aria-hidden className="pointer-events-none absolute inset-0 hidden translate-x-4 translate-y-4 border border-(--inv-gold)/70 md:block" />
        <HeroPhoto
          cover={data.cover}
          photos={data.photos}
          style={data.effects.hero}
          sizes="(min-width: 768px) 58vw, 100vw"
          className="relative h-[72svh] w-full md:h-full"
        />
      </div>
      <div className="inv-seq relative -mt-24 bg-inv-bg px-6 pt-8 pb-14 md:order-1 md:col-span-5 md:mt-0 md:bg-transparent md:p-0">
        <p className={`${label} text-inv-muted`}>The wedding of</p>
        <div>
          <h1
            data-names={namesMarker(effect, "vintage")}
            className="mt-6 font-display text-[clamp(3.25rem,12vw,7.25rem)] leading-[0.92] font-light italic [text-wrap:balance]"
          >
            <span className="block">
              <NameText text={data.groomName} effect={effect} start={0} />
            </span>
            <span className="my-1 block pl-[0.5em] text-[0.42em] text-inv-accent not-italic">&amp;</span>
            <span className="block pl-[0.75em]">
              <NameText text={data.brideName} effect={effect} start={data.groomName.length + 2} />
            </span>
          </h1>
        </div>
        {date && (
          <div className="mt-10 flex items-center gap-4">
            <span className="h-px w-12 bg-inv-ink/40" />
            <p className={`${label} tabular-nums`}>
              {date.day} · {date.month} · {date.year}
            </p>
          </div>
        )}
        <p className="mt-8 text-sm text-inv-muted">
          Trân trọng kính mời <span className="font-display text-xl text-inv-ink italic">{guest || "Quý khách"}</span>
        </p>
      </div>
    </header>
  );
}

export const atelier: LibraryDesign = {
  id: "atelier",
  stageClassName: "tl-atelier max-w-[1280px] md:grid md:grid-cols-2",
  sections: {
    hero: (ctx) => <Hero {...ctx} />,

    invitation: (ctx, s) => {
      const h = heading(s, {
        eyebrow: "Lời mời",
        title: "Trân trọng báo tin lễ thành hôn",
      });
      const { data } = ctx;
      return (
        <Chapter ctx={ctx} type="invitation" {...h}>
          <div className="mt-12 grid gap-12 md:grid-cols-12">
            {data.message && (
              <p data-reveal="" className="font-display text-[1.375rem] leading-relaxed whitespace-pre-line md:col-span-7 md:text-[1.6rem]">
                {data.message}
              </p>
            )}
            <div className="grid grid-cols-2 gap-8 text-sm leading-relaxed md:col-span-4 md:col-start-9 md:grid-cols-1">
              {(
                [
                  ["Nhà trai", data.groomFamily],
                  ["Nhà gái", data.brideFamily],
                ] as const
              ).map(([t, text], i) =>
                text ? (
                  <div key={t} data-reveal="" style={{ "--d": `${0.1 * i}s` } as CSSProperties} className="border-t border-inv-ink/15 pt-4">
                    <p className={`${label} text-inv-accent`}>{t}</p>
                    <p className="mt-3 whitespace-pre-line text-inv-ink/85">{text}</p>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        </Chapter>
      );
    },

    events: (ctx, s) => {
      const { data } = ctx;
      if (data.events.length === 0) return null;
      const h = heading(s, {
        eyebrow: "Thời gian · Địa điểm",
        title: "Lịch trình ngày cưới",
      });
      const first = data.events[0];
      return (
        <Chapter ctx={ctx} type="events" {...h}>
          <ol className="mt-14 border-b border-inv-ink/15">
            {data.events.map((e, i) => {
              const d = dateParts(e.date);
              return (
                <li
                  key={i}
                  data-reveal=""
                  style={{ "--d": `${0.08 * i}s` } as CSSProperties}
                  className="grid gap-6 border-t border-inv-ink/15 py-8 md:grid-cols-12 md:gap-10"
                >
                  <p className="font-display text-6xl leading-none font-light tabular-nums md:col-span-3 md:text-7xl">{e.time || "—"}</p>
                  <div className="md:col-span-5">
                    <p className={`${label} text-inv-accent`}>{e.title}</p>
                    {d && (
                      <p className="mt-3 text-lg">
                        {d.weekday}, {d.day}/{d.month}/{d.year}
                      </p>
                    )}
                    {e.lunar && <p className="mt-1 font-display text-lg text-inv-muted italic">{e.lunar}</p>}
                    {e.venue && <p className="mt-4 font-display text-2xl">{e.venue}</p>}
                    {e.address && <p className="mt-1 text-sm whitespace-pre-line text-inv-muted">{e.address}</p>}
                    {hasPlace(e) && (
                      <DirectionsLink
                        event={e}
                        className={`${label} mt-5 inline-block border-b border-inv-accent pb-1 text-inv-accent transition-opacity hover:opacity-70`}
                      >
                        Chỉ đường →
                      </DirectionsLink>
                    )}
                  </div>
                  {hasPlace(e) && <EventMap event={e} className="aspect-4/3 w-full border-0 grayscale-[0.4] md:col-span-4" />}
                </li>
              );
            })}
          </ol>
          <div data-reveal="" className="mt-14 md:w-1/2">
            <p className={`${label} text-inv-muted`}>Còn lại tới {first.title.toLowerCase()}</p>
            <Countdown target={eventTimestamp(first)} className="tl-countdown mt-4" />
          </div>
        </Chapter>
      );
    },

    album: (ctx, s) => {
      const { data } = ctx;
      if (data.photos.length === 0) return null;
      const h = heading(s, { eyebrow: "Album", title: "Những khoảnh khắc" });
      return (
        <Chapter ctx={ctx} type="album" {...h}>
          <div className="tl-album mt-12 -mx-2 md:mx-0">
            <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
          </div>
        </Chapter>
      );
    },

    rsvp: (ctx, s) => {
      if (!showRsvp(ctx)) return null;
      const h = heading(s, { eyebrow: "RSVP", title: "Xác nhận tham dự" });
      return (
        <Chapter ctx={ctx} type="rsvp" {...h} className={showWishes(ctx) ? "md:col-span-1 md:pr-8" : ""}>
          <div data-reveal="" className="mt-10">
            <RsvpForm slug={ctx.data.slug} preview={ctx.formsPreview} />
          </div>
        </Chapter>
      );
    },

    wishes: (ctx, s) => {
      if (!showWishes(ctx)) return null;
      const h = heading(s, { eyebrow: "Guestbook", title: "Lời chúc" });
      return (
        <Chapter ctx={ctx} type="wishes" {...h} className={showRsvp(ctx) ? "md:col-span-1 md:pl-8" : ""}>
          <div data-reveal="" className="mt-10">
            <WishBook slug={ctx.data.slug} initial={ctx.wishes} preview={ctx.formsPreview} />
          </div>
        </Chapter>
      );
    },

    footer: (ctx, s) => {
      const thanks = typeof (s.config as { thanks?: unknown }).thanks === "string" ? (s.config as { thanks: string }).thanks : "Cảm ơn bạn!";
      const { data } = ctx;
      return (
        <footer
          data-reveal=""
          className="flex flex-col items-start gap-8 border-t border-inv-ink/15 px-6 py-20 md:col-span-2 md:flex-row md:items-end md:justify-between md:px-16"
        >
          <div>
            <p className="font-display text-[clamp(2.5rem,7vw,5rem)] leading-none font-light italic">{thanks}</p>
            <p className={`${label} mt-6 text-inv-muted`}>
              {data.groomName} &amp; {data.brideName}
            </p>
          </div>
          <div className="flex items-end gap-6">
            <Monogram letters={monogram(data.groomName, data.brideName)} className="size-20 text-inv-accent" />
            <a href="/" className={`${label} text-inv-muted transition-colors hover:text-inv-accent`}>
              Ngọc Xinh Studio
            </a>
          </div>
        </footer>
      );
    },
  },
};
