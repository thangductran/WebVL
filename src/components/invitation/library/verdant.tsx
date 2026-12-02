// E · Verdant – garden editorial. Ảnh mặt nạ hữu cơ, lá dương xỉ tự vẽ, bố cục xen kẽ trái/phải, dải nghỉ lời mời toàn bề rộng.
import type { CSSProperties, ReactNode } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import { EventCalendar } from "../event-calendar";
import { DirectionsLink, EventMap, hasPlace } from "../event-card";
import { NameText, namesMarker } from "../families";
import { HeroPhoto } from "../hero-photo";
import { RsvpForm } from "../rsvp-form";
import { WishBook } from "../wish-book";
import { FernFrond, LeafRule } from "./ornaments";
import { dateParts, firstEvent, heading, showRsvp, showWishes, type DesignContext, type LibraryDesign } from "./shared";

/** Mặt nạ hữu cơ: bo góc không đều */
const ORGANIC = "rounded-[58%_42%_46%_54%/44%_52%_48%_56%]";

function Title({ eyebrow, title, align = "left" }: { eyebrow: string; title: string; align?: "left" | "right" | "center" }) {
  const a = align === "right" ? "md:text-right md:items-end" : align === "center" ? "text-center items-center" : "";
  return (
    <div data-reveal="" className={`flex flex-col ${a}`}>
      <p className="tl-label text-inv-accent">{eyebrow}</p>
      <h2 className="mt-3 font-display text-[clamp(2.2rem,6vw,3.5rem)] leading-[1.05]">{title}</h2>
      <LeafRule className="mt-4 w-40 text-inv-accent" />
    </div>
  );
}

function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`mx-auto w-full max-w-[1100px] px-6 py-16 md:px-12 md:py-24 ${className}`}>{children}</section>;
}

function Hero({ data, guest }: DesignContext) {
  const date = dateParts(firstEvent(data)?.date);
  const effect = data.effects.names;
  return (
    <header className="relative overflow-hidden px-6 pt-14 pb-16 md:grid md:min-h-[92svh] md:grid-cols-12 md:items-center md:gap-8 md:px-12 md:py-20">
      <FernFrond className="tl-sway pointer-events-none absolute right-0 bottom-0 z-[1] w-24 -scale-x-100 text-inv-accent md:right-auto md:left-4 md:w-44 md:scale-x-100" />
      <div className="inv-seq relative md:order-2 md:col-span-5 md:col-start-8">
        <p className="tl-label text-inv-muted">We are getting married</p>
        <div>
          <h1 data-names={namesMarker(effect, "vintage")} className="mt-6 font-display text-[clamp(3rem,12vw,6rem)] leading-[0.95] not-italic">
            <span className="block">
              <NameText text={data.groomName} effect={effect} start={0} />
            </span>
            <span className="block pl-[1.2em] text-[0.6em] text-inv-accent italic">&amp; </span>
            <span className="block">
              <NameText text={data.brideName} effect={effect} start={data.groomName.length + 2} />
            </span>
          </h1>
        </div>
        {date && (
          <p className="mt-8 flex items-baseline gap-3">
            <span className="font-display text-4xl tabular-nums">{date.day}</span>
            <span className="tl-label text-inv-muted">
              {date.monthName} · {date.year}
            </span>
          </p>
        )}
        <p className="mt-6 text-sm text-inv-muted">
          Kính mời <span className="font-display text-xl text-inv-ink italic">{guest || "Quý khách"}</span>
        </p>
      </div>
      <div className="relative mt-12 ml-auto w-[86%] max-w-[460px] md:order-1 md:col-span-6 md:col-start-2 md:mt-0 md:w-full">
        <span aria-hidden className={`absolute -inset-3 ${ORGANIC} bg-(--inv-wash1)`} />
        <HeroPhoto
          cover={data.cover}
          photos={data.photos}
          style={data.effects.hero}
          sizes="(min-width: 768px) 46vw, 86vw"
          className={`relative aspect-[4/5] w-full ${ORGANIC}`}
        />
      </div>
    </header>
  );
}

export const verdant: LibraryDesign = {
  id: "verdant",
  stageClassName: "tl-verdant max-w-[1240px]",
  sections: {
    hero: (ctx) => <Hero {...ctx} />,

    invitation: (ctx, s) => {
      const { data } = ctx;
      const h = heading(s, {
        eyebrow: "Trân trọng báo tin",
        title: "Lễ thành hôn",
      });
      return (
        <>
          {data.message && (
            <section className="bg-(--inv-deep) px-6 py-20 text-(--inv-on-deep) md:px-12 md:py-28">
              <p
                data-reveal=""
                className="mx-auto max-w-[24em] text-center font-display text-[clamp(1.4rem,4.2vw,2.3rem)] leading-snug whitespace-pre-line italic"
              >
                “{data.message}”
              </p>
            </section>
          )}
          <Wrap className="md:grid md:grid-cols-12 md:gap-10">
            <div className="md:col-span-5">
              <Title {...h} />
            </div>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 md:col-span-7 md:mt-0">
              {(
                [
                  ["Nhà trai", data.groomFamily, "left"],
                  ["Nhà gái", data.brideFamily, "right"],
                ] as const
              ).map(([t, text, from]) =>
                text ? (
                  <div key={t} data-reveal={from} className="rounded-[28px_8px_28px_8px] bg-inv-surface p-6 ring-1 ring-inv-accent/15">
                    <p className="tl-label text-inv-accent">{t}</p>
                    <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{text}</p>
                  </div>
                ) : null,
              )}
            </div>
          </Wrap>
        </>
      );
    },

    events: (ctx, s) => {
      const { data } = ctx;
      if (data.events.length === 0) return null;
      const h = heading(s, {
        eyebrow: "Thời gian · Địa điểm",
        title: "Hẹn gặp ở khu vườn",
      });
      return (
        <Wrap className="md:grid md:grid-cols-12 md:gap-10">
          <div className="md:order-2 md:col-span-5 md:col-start-8">
            <Title {...h} align="right" />
            <div data-reveal="zoom" className="mt-10">
              <EventCalendar event={data.events[0]} />
            </div>
          </div>
          <div className="mt-10 space-y-6 md:order-1 md:col-span-7 md:mt-0">
            {data.events.map((e, i) => {
              const d = dateParts(e.date);
              return (
                <article
                  key={i}
                  data-reveal={i % 2 ? "right" : "left"}
                  style={{ "--d": `${0.08 * i}s` } as CSSProperties}
                  className="rounded-[32px_10px_32px_10px] bg-inv-surface p-6 ring-1 ring-inv-accent/15 md:p-8"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="tl-label text-inv-accent">{e.title}</p>
                    {e.time && <p className="font-display text-4xl tabular-nums">{e.time}</p>}
                  </div>
                  {d && (
                    <p className="mt-2 text-sm">
                      {d.weekday}, {d.day}/{d.month}/{d.year}
                    </p>
                  )}
                  {e.lunar && <p className="mt-1 font-display text-lg text-inv-muted italic">{e.lunar}</p>}
                  {hasPlace(e) && (
                    <>
                      <LeafRule className="my-5 w-32 text-inv-accent" />
                      {e.venue && <p className="font-display text-2xl">{e.venue}</p>}
                      {e.address && <p className="mt-1 text-sm whitespace-pre-line text-inv-muted">{e.address}</p>}
                      <DirectionsLink
                        event={e}
                        className="tl-label mt-5 inline-flex rounded-full border border-inv-accent px-5 py-3 text-inv-accent transition-colors hover:bg-inv-accent hover:text-inv-surface"
                      />
                      <EventMap event={e} className="mt-5 aspect-[16/10] w-full rounded-2xl border-0" />
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </Wrap>
      );
    },

    album: (ctx, s) => {
      const { data } = ctx;
      if (data.photos.length === 0) return null;
      const h = heading(s, { eyebrow: "Album", title: "Mùa của chúng mình" });
      return (
        <Wrap>
          <Title {...h} align="center" />
          <div className="tl-album mt-12">
            <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
          </div>
        </Wrap>
      );
    },

    rsvp: (ctx, s) => {
      if (!showRsvp(ctx)) return null;
      const h = heading(s, { eyebrow: "RSVP", title: "Xác nhận tham dự" });
      return (
        <Wrap className="md:grid md:grid-cols-12 md:gap-10">
          <div className="md:col-span-4">
            <Title {...h} />
          </div>
          <div data-reveal="" className="mt-10 rounded-[32px_10px_32px_10px] bg-inv-surface p-6 ring-1 ring-inv-accent/15 md:col-span-8 md:mt-0 md:p-10">
            <RsvpForm slug={ctx.data.slug} preview={ctx.formsPreview} />
          </div>
        </Wrap>
      );
    },

    wishes: (ctx, s) => {
      if (!showWishes(ctx)) return null;
      const h = heading(s, { eyebrow: "Guestbook", title: "Lời chúc" });
      return (
        <Wrap className="md:grid md:grid-cols-12 md:gap-10">
          <div className="md:order-2 md:col-span-4 md:col-start-9">
            <Title {...h} align="right" />
          </div>
          <div data-reveal="" className="mt-10 md:order-1 md:col-span-8 md:mt-0">
            <WishBook slug={ctx.data.slug} initial={ctx.wishes} preview={ctx.formsPreview} />
          </div>
        </Wrap>
      );
    },

    footer: (ctx, s) => {
      const c = s.config as { thanks?: unknown };
      const { data } = ctx;
      return (
        <footer data-reveal="" className="relative overflow-hidden bg-(--inv-deep) px-6 py-20 text-center text-(--inv-on-deep)">
          <FernFrond className="tl-sway pointer-events-none absolute -bottom-6 left-4 w-24 text-(--inv-gold) opacity-70" />
          <FernFrond className="tl-sway pointer-events-none absolute right-4 -bottom-6 w-24 -scale-x-100 text-(--inv-gold) opacity-70" />
          <p className="font-display text-[clamp(2.4rem,7vw,3.6rem)] italic">{typeof c.thanks === "string" ? c.thanks : "Cảm ơn bạn!"}</p>
          <p className="tl-label mt-4 opacity-80">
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
