// B · Maison Fleur – modern romantic. Cửa vòm ảnh, nhánh hoa hồng một góc, tên viết tay, thẻ mềm, đường lượn sóng.
import type { CSSProperties, ReactNode } from "react";
import { AlbumViewer } from "@/components/gallery/album-viewer";
import { EventCalendar } from "../event-calendar";
import { DirectionsLink, EventMap, hasPlace } from "../event-card";
import { NameText, namesMarker } from "../families";
import { HeroPhoto } from "../hero-photo";
import { RsvpForm } from "../rsvp-form";
import { WishBook } from "../wish-book";
import { RoseSprig, Scallop } from "./ornaments";
import { dateParts, firstEvent, heading, showRsvp, showWishes, type DesignContext, type LibraryDesign } from "./shared";

function Title({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div data-reveal="" className="text-center">
      <p className="tl-label text-inv-accent">{eyebrow}</p>
      <h2 className="mt-3 font-script text-[clamp(2.4rem,7vw,3.4rem)] leading-tight text-inv-accent">{title}</h2>
    </div>
  );
}

function Block({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`mx-auto w-full max-w-[960px] px-5 py-16 md:py-24 ${className}`}>
      <Scallop className="mx-auto mb-14 max-w-48 text-inv-accent/40" />
      {children}
    </section>
  );
}

function Hero({ data, guest }: DesignContext) {
  const date = dateParts(firstEvent(data)?.date);
  const effect = data.effects.names;
  return (
    <header className="relative overflow-hidden px-5 pt-14 pb-16 md:grid md:grid-cols-2 md:items-center md:gap-16 md:px-16 md:py-24">
      <div className="relative mx-auto w-full max-w-[340px] md:max-w-[440px]">
        <HeroPhoto
          cover={data.cover}
          photos={data.photos}
          style={data.effects.hero}
          sizes="(min-width: 768px) 440px, 340px"
          className="aspect-[4/5.4] w-full rounded-t-full ring-1 ring-inv-accent/25 ring-offset-8 ring-offset-inv-bg"
        />
        <RoseSprig className="tl-sway pointer-events-none absolute -right-10 -bottom-8 w-36 text-inv-accent md:-right-16 md:w-44" />
      </div>
      <div className="inv-seq relative mt-12 text-center md:mt-0 md:text-left">
        <p className="tl-label text-inv-muted">Save the date</p>
        <div>
          <h1 data-names={namesMarker(effect, "script")} className="mt-5 font-script text-[clamp(3rem,13vw,5.5rem)] leading-[1.05] text-inv-ink">
            <span className="block whitespace-nowrap">
              <NameText text={data.groomName} effect={effect} start={0} />
            </span>
            <span className="block font-display text-[0.45em] text-inv-accent italic">và</span>
            <span className="block whitespace-nowrap">
              <NameText text={data.brideName} effect={effect} start={data.groomName.length + 2} />
            </span>
          </h1>
        </div>
        {date && (
          <p className="mt-8 font-display text-2xl tracking-[0.25em] text-inv-accent tabular-nums">
            {date.day} · {date.month} · {date.year}
          </p>
        )}
        <div className="mt-8 inline-block rounded-full bg-inv-surface px-6 py-3 ring-1 ring-inv-accent/20">
          <p className="tl-label text-inv-muted">Trân trọng kính mời</p>
          <p className="mt-1 font-display text-xl italic">{guest || "Quý khách"}</p>
        </div>
      </div>
    </header>
  );
}

export const maisonFleur: LibraryDesign = {
  id: "maison-fleur",
  stageClassName: "tl-maison-fleur max-w-[1180px]",
  sections: {
    hero: (ctx) => <Hero {...ctx} />,

    invitation: (ctx, s) => {
      const { data } = ctx;
      const h = heading(s, {
        eyebrow: "Trân trọng báo tin",
        title: "Lễ thành hôn",
      });
      return (
        <Block>
          <Title {...h} />
          {data.message && (
            <p
              data-reveal=""
              className="mx-auto mt-10 max-w-[34em] text-center text-[1.0625rem] leading-relaxed font-light whitespace-pre-line text-inv-ink/85"
            >
              {data.message}
            </p>
          )}
          {(data.groomFamily || data.brideFamily) && (
            <div className="mx-auto mt-12 grid max-w-2xl gap-5 sm:grid-cols-2">
              {(
                [
                  ["Nhà trai", data.groomFamily, "left"],
                  ["Nhà gái", data.brideFamily, "right"],
                ] as const
              ).map(([t, text, from]) => (
                <div key={t} data-reveal={from} className="rounded-3xl bg-inv-surface px-6 py-7 text-center ring-1 ring-inv-accent/15">
                  <p className="tl-label text-inv-accent">{t}</p>
                  <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{text}</p>
                </div>
              ))}
            </div>
          )}
        </Block>
      );
    },

    events: (ctx, s) => {
      const { data } = ctx;
      if (data.events.length === 0) return null;
      const h = heading(s, {
        eyebrow: "Thời gian · Địa điểm",
        title: "Ngày chung đôi",
      });
      return (
        <Block>
          <Title {...h} />
          <div data-reveal="zoom" className="mx-auto mt-10 max-w-sm">
            <EventCalendar event={data.events[0]} />
          </div>
          <div className={`mt-10 grid gap-6 ${data.events.length > 1 ? "md:grid-cols-2" : "mx-auto max-w-md"}`}>
            {data.events.map((e, i) => {
              const d = dateParts(e.date);
              return (
                <article
                  key={i}
                  data-reveal=""
                  style={{ "--d": `${0.08 * i}s` } as CSSProperties}
                  className="overflow-hidden rounded-t-[999px] rounded-b-3xl bg-inv-surface px-6 pt-14 pb-8 text-center ring-1 ring-inv-accent/15"
                >
                  <p className="tl-label text-inv-accent">{e.title}</p>
                  {e.time && <p className="mt-4 font-display text-5xl leading-none tabular-nums">{e.time}</p>}
                  {d && (
                    <p className="mt-3 text-sm">
                      {d.weekday}, {d.day}/{d.month}/{d.year}
                    </p>
                  )}
                  {e.lunar && <p className="mt-1 font-display text-lg text-inv-muted italic">{e.lunar}</p>}
                  {hasPlace(e) && (
                    <>
                      {e.venue && <p className="mt-5 font-display text-xl">{e.venue}</p>}
                      {e.address && <p className="mt-1 text-sm whitespace-pre-line text-inv-muted">{e.address}</p>}
                      <DirectionsLink
                        event={e}
                        className="tl-label mt-5 inline-flex rounded-full bg-inv-accent px-6 py-3 text-inv-surface transition-opacity hover:opacity-85"
                      />
                      <EventMap event={e} className="mt-5 aspect-4/3 w-full rounded-2xl border-0" />
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </Block>
      );
    },

    album: (ctx, s) => {
      const { data } = ctx;
      if (data.photos.length === 0) return null;
      const h = heading(s, {
        eyebrow: "Album",
        title: "Khoảnh khắc yêu thương",
      });
      return (
        <Block>
          <Title {...h} />
          <div className="tl-album mt-10 overflow-hidden rounded-3xl bg-inv-surface p-2 ring-1 ring-inv-accent/15">
            <AlbumViewer photos={data.photos} title={`${data.groomName} & ${data.brideName}`} layout="grid" reveal />
          </div>
        </Block>
      );
    },

    rsvp: (ctx, s) => {
      if (!showRsvp(ctx)) return null;
      const h = heading(s, { eyebrow: "RSVP", title: "Bạn sẽ đến chứ?" });
      return (
        <Block className="max-w-[640px]">
          <Title {...h} />
          <div data-reveal="zoom" className="mt-10 rounded-3xl bg-inv-surface p-6 ring-1 ring-inv-accent/15 md:p-10">
            <RsvpForm slug={ctx.data.slug} preview={ctx.formsPreview} />
          </div>
        </Block>
      );
    },

    wishes: (ctx, s) => {
      if (!showWishes(ctx)) return null;
      const h = heading(s, { eyebrow: "Guestbook", title: "Gửi lời chúc" });
      return (
        <Block className="max-w-[640px]">
          <Title {...h} />
          <div data-reveal="zoom" className="mt-10">
            <WishBook slug={ctx.data.slug} initial={ctx.wishes} preview={ctx.formsPreview} />
          </div>
        </Block>
      );
    },

    footer: (ctx, s) => {
      const c = s.config as { thanks?: unknown };
      const { data } = ctx;
      return (
        <footer data-reveal="" className="relative overflow-hidden px-5 pt-16 pb-20 text-center">
          <RoseSprig className="mx-auto w-24 -scale-x-100 text-inv-accent" />
          <p className="mt-4 font-script text-5xl text-inv-accent">{typeof c.thanks === "string" ? c.thanks : "Cảm ơn bạn!"}</p>
          <p className="mt-3 font-display text-2xl italic">
            {data.groomName} &amp; {data.brideName}
          </p>
          <a href="/" className="tl-label mt-10 inline-block text-inv-muted transition-colors hover:text-inv-accent">
            Thiệp cưới · Ngọc Xinh Studio
          </a>
        </footer>
      );
    },
  },
};
