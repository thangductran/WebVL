// Bố cục riêng của từng phong cách thiệp: phần đầu (hero), tên, tiêu đề mỗi phần, trang trí màn "Mở thiệp".
import { DEEP_FAMILIES, dotDate, type Family, type InvitationView, type NameStyle, type TemplateTheme } from "@/lib/invitation";
import { HeroPhoto } from "./hero-photo";
import {
  AuspiciousCloud,
  Awning,
  CloudRing,
  Confetti,
  Crest,
  Damask,
  FilmLeader,
  FilmStrip,
  FlowerCluster,
  Heart,
  Lantern,
  LemonSprig,
  OrnateFrame,
  PaperGrain,
  PorcelainRing,
  Stamp,
  Tape,
  Ticket,
  TileBand,
  WatercolorWash,
  WaveBand,
  Wildflowers,
} from "./art";
import { Branch, Divider, DoubleHappiness } from "./ornaments";

/** Phong cách dùng chữ viết tay cho tên và tiêu đề */
export const SCRIPT_FAMILIES: Family[] = ["floral", "watercolor", "playful", "botanical", "riviera"];

/** Tách chữ thành từng ký tự để hiện lần lượt (gõ phím / từng chữ cái) */
function Chars({ text, start, mode }: { text: string; start: number; mode: "type" | "letters" }) {
  return (
    <span className={`inv-chars inv-chars-${mode}`} aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={i} aria-hidden style={{ "--i": start + i } as React.CSSProperties}>
          {ch}
        </span>
      ))}
    </span>
  );
}

/** Tên, có thể kèm hiệu ứng chữ (chỉ áp dụng trong phần đầu thiệp). Dùng lại ở thư viện mẫu mới */
export function NameText({ text, effect, start }: { text: string; effect?: NameStyle; start: number }) {
  if (effect === "typewriter") return <Chars text={text} start={start} mode="type" />;
  if (effect === "letters") return <Chars text={text} start={start} mode="letters" />;
  return <>{text}</>;
}

/** Giá trị data-names: kiểu chữ chọn riêng (không phải "Theo mẫu") ghi đè hiệu ứng mặc định của phong cách */
export function namesMarker(effect: NameStyle | undefined, fallback: "script" | "caps" | "vintage") {
  const split = effect === "typewriter" || effect === "letters";
  return effect && effect !== "auto" ? (split ? "chars" : effect) : fallback;
}

export function Names({ data, family, className = "", effect }: { data: InvitationView; family: Family; className?: string; effect?: NameStyle }) {
  const g = data.groomName;
  const b = data.brideName;
  const marker = (fallback: "script" | "caps" | "vintage") => namesMarker(effect, fallback);
  const groom = <NameText text={g} effect={effect} start={0} />;
  const bride = <NameText text={b} effect={effect} start={g.length + 2} />;
  const caret = effect === "typewriter" ? <span aria-hidden className="inv-caret" /> : null;
  if (SCRIPT_FAMILIES.includes(family)) {
    return (
      <p data-names={marker("script")} className={`font-script leading-tight ${className}`}>
        <span className="block whitespace-nowrap">{groom}</span>
        <span className="block text-[0.7em] text-inv-accent">&</span>
        <span className="block whitespace-nowrap">
          {bride}
          {caret}
        </span>
      </p>
    );
  }
  if (family === "vintage") {
    return (
      <p data-names={marker("vintage")} className={`font-display leading-tight italic ${className}`}>
        <span className="block">{groom}</span>
        <span className="my-1 block text-[0.6em] text-inv-accent not-italic">— & —</span>
        <span className="block">
          {bride}
          {caret}
        </span>
      </p>
    );
  }
  return (
    <p data-names={marker("caps")} className={`caps-display leading-tight ${className}`}>
      {groom}
      <span className="my-1 block font-display text-[0.7em] normal-case italic text-inv-accent">&</span>
      {bride}
      {caret}
    </p>
  );
}

export function GuestLine({ guest, className = "" }: { guest: string; className?: string }) {
  return (
    <div className={`mt-8 ${className}`}>
      <p className="label opacity-75">Trân trọng kính mời</p>
      <p className="mt-2 font-display text-2xl italic">{guest || "Quý khách"}</p>
    </div>
  );
}

/** Dấu trang trí phía trên tiêu đề mỗi phần */
function TitleMark({ family }: { family: Family }) {
  switch (family) {
    case "traditional":
    case "lantern":
      return <DoubleHappiness className="mb-3 text-2xl text-inv-accent" />;
    case "baroque":
    case "royal":
      return <Crest className="mx-auto mb-3 h-5 w-24 text-(--inv-gold)" />;
    case "botanical":
      return <Wildflowers className="mx-auto mb-2 h-9 w-20 text-inv-accent" />;
    case "cinema":
      return (
        <span
          aria-hidden
          className="mx-auto mb-3 block h-3 w-16 bg-[repeating-linear-gradient(90deg,currentColor_0_7px,transparent_7px_11px)] text-inv-accent opacity-60"
        />
      );
    case "riviera":
      return <LemonSprig className="mx-auto mb-2 size-9" />;
    case "porcelain":
      return <PorcelainRing className="mx-auto mb-3 size-9 text-inv-accent" />;
    case "watercolor":
      return <span aria-hidden className="mx-auto mb-3 block size-8 rounded-full bg-(--inv-wash1) opacity-80 blur-[2px]" />;
    case "playful":
      return <Heart className="mx-auto mb-3 size-5 text-inv-accent" />;
    default:
      return null;
  }
}

export function SectionTitle({ family, eyebrow, title }: { family: Family; eyebrow: string; title: string }) {
  const script = SCRIPT_FAMILIES.includes(family);
  return (
    <div className="text-center">
      <TitleMark family={family} />
      <p className="label text-inv-accent">{eyebrow}</p>
      <h2 className={script ? "mt-2 font-script text-4xl" : family === "vintage" ? "mt-2 font-display text-3xl italic" : "caps-display mt-3 text-2xl"}>
        {title}
      </h2>
      {family === "porcelain" ? <WaveBand className="mx-auto mt-5 w-32 text-inv-accent opacity-70" /> : <Divider className="mt-5" />}
    </div>
  );
}

type HeroProps = { data: InvitationView; theme: TemplateTheme; guest: string };

function Cover({ data, className, sizes }: { data: InvitationView; className: string; sizes: string }) {
  return <HeroPhoto cover={data.cover} photos={data.photos} style={data.effects.hero} sizes={sizes} className={className} />;
}

export function Hero({ data, theme, guest }: HeroProps) {
  const date = data.events[0] ? dotDate(data.events[0].date) : "";
  const dateLine = (cls = "") => date && <p className={`mt-5 font-display text-2xl tracking-[0.2em] lining-nums ${cls}`}>{date}</p>;

  switch (theme.family) {
    case "traditional":
      return (
        <header className="inv-seq relative overflow-hidden bg-(--inv-deep) px-6 pt-12 pb-14 text-center text-(--inv-on-deep)">
          <span aria-hidden className="pointer-events-none absolute inset-3 border border-current opacity-40" />
          <span aria-hidden className="pointer-events-none absolute inset-5 border border-current opacity-20" />
          <p className="label">Lễ thành hôn</p>
          <DoubleHappiness className="mt-5 text-6xl text-(--inv-gold)" />
          <Cover data={data} sizes="300px" className="mx-auto mt-7 aspect-3/4 w-full max-w-72.5 rounded-t-full border-[3px] border-(--inv-gold)/80" />
          <div className="mt-8 [&_.text-inv-accent]:text-(--inv-gold)">
            <Names data={data} family="traditional" className="text-3xl" effect={data.effects.names} />
          </div>
          {dateLine()}
          <GuestLine guest={guest} />
        </header>
      );

    case "floral":
      return (
        <header className="inv-seq relative overflow-hidden px-6 pt-14 pb-14 text-center">
          <Branch className="inv-draw pointer-events-none absolute -top-2 -left-4 size-36 text-inv-accent" />
          <Branch className="inv-draw pointer-events-none absolute -right-4 -bottom-2 size-36 rotate-180 text-inv-accent" />
          <p className="label text-inv-accent">We are getting married</p>
          <Cover data={data} sizes="280px" className="mx-auto mt-8 aspect-3/4 w-full max-w-67.5 rounded-[50%] ring-1 ring-inv-accent/40 ring-offset-8 ring-offset-inv-bg" />
          <div><Names data={data} family="floral" className="mt-10 text-5xl" effect={data.effects.names} /></div>
          {dateLine("text-inv-muted")}
          <GuestLine guest={guest} className="text-inv-ink" />
        </header>
      );

    case "baroque":
      return (
        <header className="relative overflow-hidden bg-(--inv-deep) px-8 pt-16 pb-16 text-center text-(--inv-on-deep)">
          <Damask className="text-(--inv-gold)" opacity={0.18} />
          <span className="inv-draw text-(--inv-gold)">
            <OrnateFrame inset={14} />
          </span>
          <div className="inv-seq relative">
            <p className="label">The wedding of</p>
            <Crest className="mx-auto mt-4 h-6 w-28 text-(--inv-gold)" />
            <div className="relative mx-auto mt-6 w-full max-w-68 p-2.5">
              <span className="text-(--inv-gold)">
                <OrnateFrame inset={0} />
              </span>
              <Cover data={data} sizes="280px" className="aspect-3/4 w-full" />
            </div>
            <div className="mt-8 [&_.text-inv-accent]:text-(--inv-gold)">
              <Names data={data} family="baroque" className="text-3xl" effect={data.effects.names} />
            </div>
            {dateLine()}
            <GuestLine guest={guest} />
          </div>
        </header>
      );

    case "porcelain":
      return (
        <header className="inv-seq relative overflow-hidden px-6 pt-14 pb-14 text-center">
          <WaveBand className="absolute inset-x-0 top-4 text-inv-accent opacity-60" />
          <p className="label mt-4 text-inv-accent">Save the date</p>
          <div className="relative mx-auto mt-8 aspect-square w-full max-w-80">
            <PorcelainRing className="inv-ring absolute inset-0 h-full w-full text-inv-accent" />
            <Cover data={data} sizes="260px" className="absolute inset-[15%] rounded-full" />
          </div>
          <div><Names data={data} family="porcelain" className="mt-8 text-3xl text-inv-accent" effect={data.effects.names} /></div>
          {dateLine()}
          <GuestLine guest={guest} />
          <WaveBand className="absolute inset-x-0 bottom-4 text-inv-accent opacity-60" />
        </header>
      );

    case "royal":
      return (
        <header className="inv-seq relative overflow-hidden bg-(--inv-deep) px-8 pt-16 pb-16 text-center text-(--inv-on-deep)">
          <span aria-hidden className="pointer-events-none absolute inset-4 border-2 border-(--inv-gold)/80" />
          <span aria-hidden className="pointer-events-none absolute inset-6 border border-(--inv-gold)/50" />
          <Crest className="mx-auto h-7 w-32 text-(--inv-gold)" />
          <p className="label mt-4">Lễ thành hôn</p>
          <Cover data={data} sizes="280px" className="mx-auto mt-7 aspect-3/4 w-full max-w-68 rounded-t-[999px] border-2 border-(--inv-gold) p-1.5 [&_img]:rounded-t-[999px]" />
          <div className="mt-8 [&_.text-inv-accent]:text-(--inv-gold)">
            <Names data={data} family="royal" className="text-3xl" effect={data.effects.names} />
          </div>
          {dateLine("text-(--inv-gold)")}
          <GuestLine guest={guest} />
          <Crest className="mx-auto mt-8 h-5 w-24 rotate-180 text-(--inv-gold)" />
        </header>
      );

    case "watercolor":
      return (
        // pb-36: chừa chỗ cho cụm hoa góc dưới, không đè lên ngày và tên khách
        <header className="relative overflow-hidden px-6 pt-16 pb-36 text-center">
          <WatercolorWash className="-top-16 -left-20 size-72" />
          <WatercolorWash className="top-1/3 -right-24 size-80" color="var(--inv-wash2)" />
          <WatercolorWash className="-bottom-20 left-10 size-64" />
          {theme.flower && (
            <>
              <FlowerCluster flower={theme.flower} className="pointer-events-none absolute -top-4 -left-6 size-44 text-inv-accent" />
              <FlowerCluster flower={theme.flower} className="pointer-events-none absolute -right-4 -bottom-3 size-36 -scale-x-100 text-inv-accent" />
            </>
          )}
          <div className="inv-seq relative">
            <p className="label text-inv-accent">Save the date</p>
            <div className="mx-auto mt-8 w-full max-w-64 rotate-[-2.5deg] bg-white p-3 pb-12 shadow-[0_20px_40px_-20px_rgb(0_0_0/0.35)]">
              <Cover data={data} sizes="260px" className="aspect-4/5 w-full" />
            </div>
            <div><Names data={data} family="watercolor" className="mt-10 text-5xl" effect={data.effects.names} /></div>
            {dateLine("text-inv-muted")}
            <GuestLine guest={guest} />
          </div>
        </header>
      );

    case "vintage":
      return (
        <header className="relative overflow-hidden px-6 pt-14 pb-14 text-center">
          <PaperGrain />
          <span aria-hidden className="pointer-events-none absolute inset-3 border-2 border-double border-inv-accent/60" />
          <div className="inv-seq relative">
            <Stamp text="SAVE THE DATE · SAVE THE DATE · " center={date ? date.slice(-4) : "♥"} className="mx-auto size-24 text-inv-accent" />
            <div className="relative mx-auto mt-8 w-full max-w-64 rotate-[1.5deg] border-10 border-inv-surface shadow-[0_18px_36px_-18px_rgb(0_0_0/0.4)]">
              <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-[-4deg]" />
              <Cover data={data} sizes="260px" className="aspect-4/5 w-full sepia-[0.15]" />
            </div>
            <div><Names data={data} family="vintage" className="mt-10 text-4xl" effect={data.effects.names} /></div>
            {dateLine("text-inv-accent")}
            <GuestLine guest={guest} />
          </div>
        </header>
      );

    case "playful":
      return (
        <header className="relative overflow-hidden px-6 pt-14 pb-14 text-center">
          <Confetti />
          <div className="inv-seq relative">
            <p className="label inline-flex items-center gap-2 rounded-full bg-inv-accent px-4 py-2 text-inv-surface">
              <Heart className="size-3" /> Just married
            </p>
            <Cover data={data} sizes="280px" className="mx-auto mt-8 aspect-square w-full max-w-68 rounded-[2.5rem] border-8 border-white shadow-[0_18px_40px_-18px_rgb(0_0_0/0.3)]" />
            <div><Names data={data} family="playful" className="mt-9 text-5xl" effect={data.effects.names} /></div>
            {dateLine("text-inv-accent")}
            <GuestLine guest={guest} />
          </div>
        </header>
      );

    case "botanical":
      return (
        <header className="relative overflow-hidden px-6 pt-14 pb-28 text-center">
          <div className="inv-seq relative">
            <p className="label text-inv-accent">Save our date</p>
            <div className="relative mx-auto mt-7 w-full max-w-68">
              <Cover data={data} sizes="280px" className="aspect-3/4 w-full rounded-t-full" />
              <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-inv-bg to-transparent" />
              <Wildflowers className="pointer-events-none absolute -bottom-8 -left-10 w-[calc(100%+5rem)] text-inv-accent" />
            </div>
            <div><Names data={data} family="botanical" className="mt-12 text-5xl" effect={data.effects.names} /></div>
            {dateLine("text-inv-muted")}
            <GuestLine guest={guest} className="text-inv-ink" />
          </div>
          <Wildflowers className="pointer-events-none absolute -bottom-3 -left-8 w-40 text-inv-accent opacity-45" />
          <Wildflowers className="pointer-events-none absolute -right-8 -bottom-3 w-40 -scale-x-100 text-inv-accent opacity-45" />
        </header>
      );

    case "cinema": {
      const first = data.events[0];
      return (
        <header className="relative overflow-hidden bg-(--inv-deep) px-10 pt-14 pb-16 text-center text-(--inv-on-deep)">
          <FilmStrip className="left-0" />
          <FilmStrip className="right-0 [&>span]:[animation-direction:reverse]" />
          <div className="inv-seq relative">
            <p className="label opacity-80">A love story</p>
            <p className="mt-2 font-display text-xl italic text-(--inv-gold)">Premiere</p>
            {data.cover && (
              <div className="relative mx-auto mt-6 w-full max-w-68 overflow-hidden rounded-sm ring-1 ring-(--inv-gold)/50">
                <Cover data={data} sizes="280px" className={`aspect-3/4 w-full ${theme.mono ? "grayscale" : "sepia-[0.12]"}`} />
                <span aria-hidden className="pointer-events-none absolute inset-0 shadow-[inset_0_0_70px_rgb(0_0_0/0.55)]" />
                <FilmLeader />
              </div>
            )}
            <div className="mt-8 [&_.text-inv-accent]:text-(--inv-gold)">
              <Names data={data} family="cinema" className="text-3xl" effect={data.effects.names} />
            </div>
            <p className="label mt-4 opacity-70">Coming soon</p>
            {first && date && (
              <Ticket
                className="mt-6"
                stub={
                  <>
                    <p className="label text-[0.6rem] opacity-70">Admit</p>
                    <p className="mt-1 font-display text-3xl leading-none text-(--inv-gold)">2</p>
                  </>
                }
              >
                <p className="label text-[0.6rem] text-(--inv-gold)">{first.title}</p>
                <p className="mt-1 font-display text-xl lining-nums">{date}</p>
                {(first.time || first.venue) && (
                  <p className="mt-0.5 truncate text-xs opacity-75">{[first.time, first.venue].filter(Boolean).join(" · ")}</p>
                )}
              </Ticket>
            )}
            <GuestLine guest={guest} />
          </div>
        </header>
      );
    }

    case "lantern":
      return (
        <header className="relative overflow-hidden bg-(--inv-deep) px-6 pt-24 pb-20 text-center text-(--inv-on-deep)">
          <Lantern className="absolute top-0 left-4 h-30 w-11" />
          <Lantern className="absolute top-0 left-16 h-20 w-7" delay={-1.1} />
          <Lantern className="absolute top-0 right-4 h-30 w-11" delay={-0.6} />
          <Lantern className="absolute top-0 right-16 h-20 w-7" delay={-1.7} />
          <div className="absolute bottom-5 -left-8 w-44 text-(--inv-gold) opacity-40">
            <AuspiciousCloud className="inv-drift w-full" />
          </div>
          <div className="absolute right-0 bottom-16 w-32 -scale-x-100 text-(--inv-gold) opacity-30">
            <AuspiciousCloud className="inv-drift w-full [animation-delay:-4s]" />
          </div>
          <div className="inv-seq relative">
            <p className="label">Lễ thành hôn</p>
            <div className="relative mx-auto mt-5 flex size-28 items-center justify-center">
              <CloudRing className="absolute inset-0 h-full w-full text-(--inv-gold)" />
              <DoubleHappiness className="text-5xl text-(--inv-gold)" />
            </div>
            <Cover
              data={data}
              sizes="280px"
              className="mx-auto mt-6 aspect-square w-full max-w-68 rounded-full border-[3px] border-(--inv-gold) p-1.5 [&_img]:rounded-full"
            />
            <div className="mt-8 [&_.text-inv-accent]:text-(--inv-gold)">
              <Names data={data} family="lantern" className="text-3xl" effect={data.effects.names} />
            </div>
            {dateLine("text-(--inv-gold)")}
            <GuestLine guest={guest} />
          </div>
        </header>
      );

    case "riviera":
      return (
        <header className="relative overflow-hidden pb-20 text-center">
          <Awning className="h-12 text-inv-accent" />
          <div className="inv-seq relative px-6 pt-8">
            <p className="label text-inv-accent">Save the date</p>
            <div className="relative mx-auto mt-6 w-full max-w-68 rounded-t-full bg-inv-surface p-2.5 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.35)] ring-1 ring-inv-accent/20">
              <Cover data={data} sizes="280px" className="aspect-3/4 w-full rounded-t-full" />
              <LemonSprig className="pointer-events-none absolute -right-9 -bottom-7 size-24" />
              <LemonSprig className="pointer-events-none absolute top-6 -left-9 size-18 -scale-x-100" />
            </div>
            <div><Names data={data} family="riviera" className="mt-10 text-5xl text-inv-accent" effect={data.effects.names} /></div>
            {dateLine()}
            <GuestLine guest={guest} />
          </div>
          <TileBand className="absolute inset-x-0 bottom-0 text-inv-accent" />
        </header>
      );

    default:
      return (
        <header className="inv-seq px-6 pt-14 pb-14 text-center">
          <p className="label text-inv-accent">Save the date</p>
          <Cover data={data} sizes="(min-width: 480px) 384px, 90vw" className="mx-auto mt-8 aspect-3/4 w-full max-w-sm" />
          <div><Names data={data} family="minimal" className="mt-10 text-4xl" effect={data.effects.names} /></div>
          {dateLine()}
          <Divider className="mt-6" />
          <GuestLine guest={guest} />
        </header>
      );
  }
}

/** Trang trí nền màn "Mở thiệp" */
export function EnvelopeDecor({ theme }: { theme: TemplateTheme }) {
  switch (theme.family) {
    case "floral":
      return (
        <>
          <Branch className="pointer-events-none absolute top-0 left-0 size-48 text-inv-accent" />
          <Branch className="pointer-events-none absolute right-0 bottom-0 size-48 rotate-180 text-inv-accent" />
        </>
      );
    case "baroque":
      return (
        <span className="text-(--inv-gold)">
          <Damask opacity={0.1} />
          <OrnateFrame inset={18} />
        </span>
      );
    case "royal":
      return (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-5 border-2 border-(--inv-gold)/70" />
          <span aria-hidden className="pointer-events-none absolute inset-7 border border-(--inv-gold)/40" />
        </>
      );
    case "porcelain":
      return (
        <>
          <WaveBand className="absolute inset-x-0 top-6 text-inv-accent opacity-50" />
          <WaveBand className="absolute inset-x-0 bottom-6 text-inv-accent opacity-50" />
        </>
      );
    case "watercolor":
      return (
        <>
          <WatercolorWash className="-top-10 -left-16 size-80" />
          <WatercolorWash className="-right-20 -bottom-10 size-96" color="var(--inv-wash2)" />
          {theme.flower && <FlowerCluster flower={theme.flower} className="pointer-events-none absolute -bottom-4 -left-4 size-52 text-inv-accent" />}
        </>
      );
    case "vintage":
      return (
        <>
          <PaperGrain />
          <span aria-hidden className="pointer-events-none absolute inset-4 border-2 border-double border-inv-accent/50" />
        </>
      );
    case "playful":
      return <Confetti />;
    case "botanical":
      return (
        <>
          <Wildflowers className="pointer-events-none absolute -top-2 left-0 w-full -scale-y-100 text-inv-accent opacity-50" />
          <Wildflowers className="pointer-events-none absolute -bottom-2 left-0 w-full text-inv-accent opacity-60" />
        </>
      );
    case "cinema":
      return (
        <>
          <FilmStrip className="left-0" />
          <FilmStrip className="right-0" />
        </>
      );
    case "lantern":
      return (
        <>
          <Lantern className="absolute top-0 left-5 h-30 w-11" />
          <Lantern className="absolute top-0 right-5 h-30 w-11" delay={-0.8} />
          <div className="absolute bottom-6 -left-6 w-40 text-(--inv-gold) opacity-35">
            <AuspiciousCloud className="inv-drift w-full" />
          </div>
        </>
      );
    case "riviera":
      return (
        <>
          <Awning className="absolute inset-x-0 top-0 h-12 text-inv-accent" />
          <TileBand className="absolute inset-x-0 bottom-0 text-inv-accent" />
        </>
      );
    default:
      return null;
  }
}

/** Dấu trang trí lớn phía trên tên ở màn "Mở thiệp" */
export function EnvelopeMark({ theme }: { theme: TemplateTheme }) {
  switch (theme.family) {
    case "traditional":
    case "lantern":
      return <DoubleHappiness className="mb-4 text-6xl text-(--inv-gold)" />;
    case "cinema":
      return <p className="label mb-4 opacity-70">A love story · Premiere</p>;
    case "riviera":
      return <LemonSprig className="mx-auto mb-3 size-16" />;
    case "botanical":
      return <Wildflowers className="mx-auto mb-3 h-14 w-32 text-inv-accent" />;
    case "baroque":
    case "royal":
      return <Crest className="mx-auto mb-5 h-8 w-36 text-(--inv-gold)" />;
    case "porcelain":
      return <PorcelainRing className="mx-auto mb-5 size-24 text-inv-accent" />;
    case "vintage":
      return <Stamp text="SAVE THE DATE · SAVE THE DATE · " center="♥" className="mx-auto mb-5 size-24 text-inv-accent" />;
    case "playful":
      return <Heart className="mx-auto mb-4 size-9 text-inv-accent" />;
    default:
      return null;
  }
}

/** Phong cách có phần đầu nền đậm – màn "Mở thiệp" dùng nền đậm cho đồng bộ */
export const DEEP_ENVELOPE: Family[] = DEEP_FAMILIES;
