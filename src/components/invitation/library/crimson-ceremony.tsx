// C · Crimson Ceremony – đám cưới Việt đương đại. Dải đỏ trầm, ngày cưới là nhân vật chính, ảnh viền vàng đè dải màu,
// "Nhà trai / Nhà gái" hai cột, sự kiện là dòng thời gian nghi lễ, dải hồi văn.
import type { CSSProperties } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import { eventTimestamp } from "@/lib/invitation";
import { Countdown } from "../event-calendar";
import { DirectionsLink, EventMap, hasPlace } from "../event-card";
import { NameText, namesMarker } from "../families";
import { HeroPhoto } from "../hero-photo";
import { DoubleHappiness } from "../ornaments";
import { RsvpForm } from "../rsvp-form";
import { WishBook } from "../wish-book";
import { KeyBand } from "./ornaments";
import { dateParts, firstEvent, heading, showRsvp, showWishes, type DesignContext, type LibraryDesign } from "./shared";

function Title({ eyebrow, title, onDeep = false }: { eyebrow: string; title: string; onDeep?: boolean }) {
  return (
    <div data-reveal="" className="text-center">
      <p className={`tl-label ${onDeep ? "text-(--inv-gold)" : "text-inv-accent"}`}>{eyebrow}</p>
      <h2 className="mt-4 text-[clamp(1.5rem,4.5vw,2.25rem)] font-medium tracking-[0.18em] uppercase">{title}</h2>
      <span aria-hidden className="inv-line-grow mx-auto mt-6 block h-px w-16 bg-(--inv-gold)" />
    </div>
  );
}

function Hero({ data, guest }: DesignContext) {
  const ev = firstEvent(data);
  const date = dateParts(ev?.date);
  const effect = data.effects.names;
  return (
    <header className="relative">
      <div className="bg-(--inv-deep) px-6 pt-12 pb-40 text-(--inv-on-deep) md:grid md:grid-cols-12 md:gap-10 md:px-16 md:pt-20 md:pb-24">
        <div className="inv-seq md:col-span-6">
          <div className="flex items-center gap-4">
            <span className="flex size-14 items-center justify-center border border-(--inv-gold)/80">
              <DoubleHappiness className="text-3xl text-(--inv-gold)" />
            </span>
            <p className="tl-label text-(--inv-gold)">Lễ thành hôn</p>
          </div>
          {date && (
            <div className="mt-10 pb-2 md:pb-6">
              <div className="tl-rise flex items-end gap-5">
                <p className="font-display text-[clamp(7rem,32vw,13rem)] leading-[0.78] font-light tabular-nums">{date.day}</p>
                <div className="pb-2">
                  <p className="tl-label text-(--inv-gold)">{date.monthName}</p>
                  <p className="mt-2 font-display text-4xl tabular-nums">{date.year}</p>
                  <p className="mt-2 text-sm opacity-80">{date.weekday}</p>
                </div>
              </div>
            </div>
          )}
          <div>
            <h1
              data-names={namesMarker(effect, "caps")}
              className="mt-12 text-[clamp(1.6rem,6.5vw,2.75rem)] leading-tight font-medium tracking-[0.16em] uppercase"
            >
              <span className="block">
                <NameText text={data.groomName} effect={effect} start={0} />
              </span>
              <span className="my-1 block font-display text-[0.7em] tracking-normal text-(--inv-gold) normal-case italic">&amp;</span>
              <span className="block">
                <NameText text={data.brideName} effect={effect} start={data.groomName.length + 2} />
              </span>
            </h1>
          </div>
          {ev?.lunar && <p className="mt-6 font-display text-lg italic opacity-85">{ev.lunar}</p>}
        </div>
      </div>
      {/* Ảnh khung đứng viền vàng đè lên ranh giới dải đỏ */}
      <div className="relative z-10 mx-auto -mt-32 w-[78%] max-w-[380px] md:absolute md:top-20 md:right-16 md:mt-0 md:w-[34%] md:max-w-[420px]">
        <div className="bg-inv-surface p-2.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)]">
          <div className="relative">
            <HeroPhoto
              cover={data.cover}
              photos={data.photos}
              style={data.effects.hero}
              sizes="(min-width: 768px) 420px, 78vw"
              className="aspect-[3/4] w-full"
            />
            <span aria-hidden className="pointer-events-none absolute inset-2 border border-(--inv-gold)/80" />
          </div>
        </div>
      </div>
      <div className="px-6 pt-10 pb-4 text-center md:px-16 md:pt-24 md:text-left">
        <p className="tl-label text-inv-muted">Trân trọng kính mời</p>
        <p className="mt-2 font-display text-2xl italic">{guest || "Quý khách"}</p>
      </div>
    </header>
  );
}

export const crimsonCeremony: LibraryDesign = {
  id: "crimson-ceremony",
  stageClassName: "tl-crimson max-w-[1200px]",
  sections: {
    hero: (ctx) => <Hero {...ctx} />,

    invitation: (ctx, s) => {
      const { data } = ctx;
      const h = heading(s, {
        eyebrow: "Trân trọng báo tin",
        title: "Lễ thành hôn",
      });
      return (
        <section className="px-6 py-16 md:px-16 md:py-24">
          <KeyBand className="mb-14 text-(--inv-gold)" />
          <Title {...h} />
          {data.message && (
            <p data-reveal="" className="mx-auto mt-10 max-w-[34em] text-center leading-relaxed whitespace-pre-line text-inv-ink/85">
              {data.message}
            </p>
          )}
          {(data.groomFamily || data.brideFamily) && (
            <div className="mx-auto mt-14 grid max-w-3xl grid-cols-2">
              {(
                [
                  ["Nhà trai", data.groomFamily, "left"],
                  ["Nhà gái", data.brideFamily, "right"],
                ] as const
              ).map(([t, text, from], i) => (
                <div
                  key={t}
                  data-reveal={from}
                  className={`px-3 text-center text-sm leading-relaxed md:px-10 ${i === 0 ? "border-r border-inv-accent/60" : ""}`}
                >
                  <p className="tl-label text-inv-accent">{t}</p>
                  <p className="mt-4 whitespace-pre-line">{text}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    },

    events: (ctx, s) => {
      const { data } = ctx;
      if (data.events.length === 0) return null;
      const h = heading(s, {
        eyebrow: "Thời gian · Địa điểm",
        title: "Nghi lễ",
      });
      return (
        <section className="bg-(--inv-deep) px-6 py-20 text-(--inv-on-deep) md:px-16 md:py-28">
          <Title {...h} onDeep />
          <ol className="relative mx-auto mt-14 max-w-3xl">
            <span aria-hidden className="absolute top-2 bottom-2 left-[6.25rem] w-px bg-(--inv-gold)/50 md:left-[9.75rem]" />
            {data.events.map((e, i) => {
              const d = dateParts(e.date);
              return (
                <li
                  key={i}
                  data-reveal=""
                  style={{ "--d": `${0.1 * i}s` } as CSSProperties}
                  className="relative grid grid-cols-[5.5rem_1fr] gap-6 pb-12 last:pb-0 md:grid-cols-[8.5rem_1fr] md:gap-10"
                >
                  <div className="text-right">
                    <p className="font-display text-3xl leading-none tabular-nums md:text-4xl">{e.time || "—"}</p>
                    {d && (
                      <p className="mt-2 text-xs tracking-widest opacity-75 tabular-nums">
                        {d.day}.{d.month}
                      </p>
                    )}
                  </div>
                  <span aria-hidden className="absolute top-2 left-[6.25rem] size-3 -translate-x-1/2 rotate-45 bg-(--inv-gold) md:left-[9.75rem]" />
                  <div className="pl-2">
                    <p className="text-lg font-medium tracking-[0.14em] uppercase">{e.title}</p>
                    {d && (
                      <p className="mt-1 text-sm opacity-80">
                        {d.weekday}, {d.day}/{d.month}/{d.year}
                      </p>
                    )}
                    {e.lunar && <p className="mt-1 font-display text-lg italic opacity-85">{e.lunar}</p>}
                    {e.venue && <p className="mt-4 font-display text-2xl text-(--inv-gold)">{e.venue}</p>}
                    {e.address && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{e.address}</p>}
                    {hasPlace(e) && (
                      <>
                        <DirectionsLink
                          event={e}
                          className="tl-label mt-5 inline-flex border border-(--inv-gold) px-5 py-3 text-(--inv-gold) transition-colors hover:bg-(--inv-gold) hover:text-(--inv-deep)"
                        />
                        <EventMap event={e} className="mt-5 aspect-[16/10] w-full border-0" />
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <div data-reveal="" className="mx-auto mt-16 max-w-md border-t border-(--inv-gold)/40 pt-8 text-center">
            <p className="tl-label text-(--inv-gold)">Đếm ngược</p>
            <Countdown target={eventTimestamp(data.events[0])} className="tl-countdown mt-4" />
          </div>
        </section>
      );
    },

    album: (ctx, s) => {
      const { data } = ctx;
      if (data.photos.length === 0) return null;
      const h = heading(s, { eyebrow: "Album", title: "Khoảnh khắc" });
      return (
        <section className="px-6 py-16 md:px-16 md:py-24">
          <Title {...h} />
          <div className="tl-album mt-12 border border-(--inv-gold)/60 p-2">
            <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
          </div>
        </section>
      );
    },

    rsvp: (ctx, s) => {
      if (!showRsvp(ctx)) return null;
      const h = heading(s, { eyebrow: "RSVP", title: "Xác nhận tham dự" });
      return (
        <section className="mx-auto max-w-2xl px-6 py-16 md:py-20">
          <Title {...h} />
          <div data-reveal="zoom" className="mt-10 border-t-4 border-inv-accent bg-inv-surface p-6 md:p-10">
            <RsvpForm slug={ctx.data.slug} preview={ctx.formsPreview} />
          </div>
        </section>
      );
    },

    wishes: (ctx, s) => {
      if (!showWishes(ctx)) return null;
      const h = heading(s, { eyebrow: "Guestbook", title: "Sổ lời chúc" });
      return (
        <section className="mx-auto max-w-2xl px-6 py-16 md:py-20">
          <Title {...h} />
          <div data-reveal="zoom" className="mt-10">
            <WishBook slug={ctx.data.slug} initial={ctx.wishes} preview={ctx.formsPreview} />
          </div>
        </section>
      );
    },

    footer: (ctx, s) => {
      const c = s.config as { thanks?: unknown };
      const { data } = ctx;
      return (
        <footer data-reveal="" className="bg-(--inv-deep) px-6 pt-14 pb-16 text-center text-(--inv-on-deep)">
          <KeyBand className="mb-12 text-(--inv-gold)/70" />
          <DoubleHappiness className="text-5xl text-(--inv-gold)" />
          <p className="mt-6 text-xl tracking-[0.2em] uppercase">{typeof c.thanks === "string" ? c.thanks : "Cảm ơn bạn!"}</p>
          <p className="mt-3 font-display text-2xl italic opacity-90">
            {data.groomName} &amp; {data.brideName}
          </p>
          <a href="/" className="tl-label mt-10 inline-block opacity-70 transition-opacity hover:opacity-100">
            Thiệp cưới · Ngọc Xinh Studio
          </a>
        </footer>
      );
    },
  },
};
