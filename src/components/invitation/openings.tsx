"use client";

// Các kiểu "mở thiệp" (màn đầu tiên khách thấy). Chỉ dùng transform/opacity; CSS trong globals.css (.env-*, .cur-*, .gate-*, .book-*, .scr-*).
import type { CSSProperties, ReactNode } from "react";
import { dotDate, type InvitationView, type OpeningStyle, type TemplateTheme } from "@/lib/invitation";
import { initials } from "./effects";
import { DEEP_ENVELOPE, EnvelopeDecor, EnvelopeMark, GuestLine, Names, SCRIPT_FAMILIES as SCRIPT } from "./families";

export type OpenStage = "closed" | "opening" | "leaving" | "open";

/** Thời điểm (ms sau khi chạm) màn mở bắt đầu mờ đi / biến mất hẳn – theo từng kiểu */
export const OPENING_TIMING: Record<Exclude<OpeningStyle, "none">, { leave: number; done: number }> = {
  envelope: { leave: 1500, done: 2400 },
  curtain: { leave: 1500, done: 2300 },
  gate: { leave: 1450, done: 2250 },
  book: { leave: 1500, done: 2350 },
  scroll: { leave: 2700, done: 3500 },
};

type Props = {
  style: Exclude<OpeningStyle, "none">;
  data: InvitationView;
  theme: TemplateTheme;
  guest: string;
  stage: OpenStage;
  onOpen: () => void;
  /** Trong khung xem trước của admin: phủ khung thay vì cả màn hình */
  contained?: boolean;
};

export function Opening(props: Props) {
  const { theme, stage, contained } = props;
  const deep = DEEP_ENVELOPE.includes(theme.family);
  const vars = {
    // Màu chính của phong bì/rèm/cửa/bìa: nền đậm thì pha sắc vàng cho nổi
    "--env": deep ? "color-mix(in srgb, var(--inv-deep) 72%, var(--inv-gold))" : "var(--inv-accent)",
    "--seal": deep ? "var(--inv-gold)" : "color-mix(in srgb, var(--inv-accent) 82%, black)",
    "--seal-ink": deep ? "var(--inv-deep)" : "var(--inv-surface)",
  } as CSSProperties;

  return (
    <div
      style={vars}
      className={`env-overlay z-50 flex items-center justify-center overflow-hidden text-center ${contained ? "absolute inset-x-0 top-0 h-190" : "fixed inset-0"} ${
        deep ? "bg-(--inv-deep) text-(--inv-on-deep) [&_.text-inv-accent]:text-(--inv-gold)" : "bg-inv-bg"
      } ${stage === "leaving" ? "is-leaving" : ""}`}
    >
      {props.style === "envelope" && <EnvelopeOpening {...props} deep={deep} />}
      {props.style === "curtain" && <CurtainOpening {...props} deep={deep} />}
      {props.style === "gate" && <GateOpening {...props} deep={deep} />}
      {props.style === "book" && <BookOpening {...props} deep={deep} />}
      {props.style === "scroll" && <ScrollOpening {...props} deep={deep} />}
    </div>
  );
}

type Inner = Props & { deep: boolean };

function OpenButton({ deep, busy, onOpen, onPanel = false, children = "Mở thiệp" }: { deep: boolean; busy: boolean; onOpen: () => void; onPanel?: boolean; children?: ReactNode }) {
  const look = deep ? "bg-(--inv-gold) text-(--inv-deep)" : onPanel ? "bg-inv-surface text-inv-accent" : "bg-inv-accent text-inv-surface";
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={busy}
      className={`label mt-8 inline-flex cursor-pointer items-center gap-3 rounded-full px-8 py-4 shadow-lg transition-opacity duration-300 hover:opacity-90 disabled:opacity-0 ${look}`}
    >
      {children}
    </button>
  );
}

function Title({ deep }: { deep: boolean }) {
  return <p className={`label ${deep ? "" : "text-inv-accent"}`}>Thiệp mời cưới</p>;
}

function DateLine({ data, className = "" }: { data: InvitationView; className?: string }) {
  return data.events[0] ? <p className={`font-display tracking-[0.2em] lining-nums ${className}`}>{dotDate(data.events[0].date)}</p> : null;
}

/* ---------------- Phong bì ---------------- */
function EnvelopeOpening({ data, theme, guest, stage, onOpen, deep }: Inner) {
  const busy = stage !== "closed";
  return (
    <>
      <EnvelopeDecor theme={theme} />
      <div className="relative flex flex-col items-center px-6">
        <div className="fade-up">
          <EnvelopeMark theme={theme} />
          <Title deep={deep} />
        </div>
        <div className="env-scene mt-8">
          <div className={`env ${busy ? "is-open" : "env-float"}`}>
            <div className="env-back" />
            <div className="env-letter">
              <Names data={data} family={theme.family} className={SCRIPT.includes(theme.family) ? "text-3xl" : "text-xl"} />
              <DateLine data={data} className="mt-2 text-base text-inv-muted" />
            </div>
            <div className="env-pocket" />
            <div className="env-flap" />
            <button type="button" onClick={onOpen} disabled={busy} aria-label="Mở thiệp" className="env-seal font-display text-lg">
              {initials(data.groomName, data.brideName)}
            </button>
          </div>
        </div>
        <div className="fade-up" style={{ "--delay": "0.2s" } as CSSProperties}>
          <GuestLine guest={guest} />
          <OpenButton deep={deep} busy={busy} onOpen={onOpen} />
        </div>
      </div>
    </>
  );
}

/* ---------------- Rèm sân khấu ---------------- */
function CurtainOpening({ data, theme, guest, stage, onOpen, deep }: Inner) {
  const busy = stage !== "closed";
  return (
    <div className={`cur absolute inset-0 ${busy ? "is-open" : ""}`}>
      {/* Nội dung phía sau rèm – lộ ra khi rèm kéo */}
      <div className="cur-stage absolute inset-0 flex flex-col items-center justify-center px-8">
        <EnvelopeMark theme={theme} />
        <Names data={data} family={theme.family} className={SCRIPT.includes(theme.family) ? "text-5xl" : "text-3xl"} />
        <DateLine data={data} className="mt-4 text-xl opacity-80" />
      </div>
      <div className="cur-panel cur-left" />
      <div className="cur-panel cur-right" />
      <div className="cur-valance" />
      <div className="cur-front absolute inset-0 flex flex-col items-center justify-center px-8 text-(--inv-on-deep) [&_.text-inv-accent]:text-(--inv-gold)">
        <p className="label">Thiệp mời cưới</p>
        <p className="mt-5 font-display text-3xl italic">{data.groomName} &amp; {data.brideName}</p>
        <GuestLine guest={guest} />
        <OpenButton deep={deep} onPanel busy={busy} onOpen={onOpen}>
          Kéo rèm
        </OpenButton>
      </div>
    </div>
  );
}

/* ---------------- Cổng hai cánh ---------------- */
function GateOpening({ data, theme, guest, stage, onOpen, deep }: Inner) {
  const busy = stage !== "closed";
  return (
    <div className={`gate absolute inset-0 ${busy ? "is-open" : ""}`}>
      <div className="gate-inside absolute inset-0 flex flex-col items-center justify-center px-8">
        <EnvelopeMark theme={theme} />
        <Names data={data} family={theme.family} className={SCRIPT.includes(theme.family) ? "text-5xl" : "text-3xl"} />
      </div>
      <div className="gate-door gate-left">
        <span className="gate-handle right-4" />
      </div>
      <div className="gate-door gate-right">
        <span className="gate-handle left-4" />
      </div>
      <div className="gate-plaque absolute inset-0 flex flex-col items-center justify-center px-6 text-(--inv-on-deep) [&_.text-inv-accent]:text-(--inv-gold)">
        <div className="rounded-2xl border border-(--inv-gold)/60 bg-black/25 px-7 py-6 backdrop-blur-sm">
          <p className="label">Thiệp mời cưới</p>
          <p className="mt-4 font-display text-2xl italic">{data.groomName} &amp; {data.brideName}</p>
          <DateLine data={data} className="mt-2 text-base opacity-80" />
        </div>
        <GuestLine guest={guest} />
        <OpenButton deep={deep} onPanel busy={busy} onOpen={onOpen}>
          Mở cổng
        </OpenButton>
      </div>
    </div>
  );
}

/* ---------------- Lật trang sách ---------------- */
function BookOpening({ data, theme, guest, stage, onOpen, deep }: Inner) {
  const busy = stage !== "closed";
  return (
    <div className="relative flex flex-col items-center px-6">
      <div className="book-scene">
        <div className={`book ${busy ? "is-open" : "env-float"}`}>
          <div className="book-page">
            <p className="label text-inv-accent">Trân trọng kính mời</p>
            <p className="mt-3 font-display text-2xl italic">{guest || "Quý khách"}</p>
            <div className="mx-auto my-5 h-px w-12 bg-inv-accent/40" />
            <Names data={data} family={theme.family} className={SCRIPT.includes(theme.family) ? "text-3xl" : "text-lg"} />
            <DateLine data={data} className="mt-3 text-sm text-inv-muted" />
          </div>
          <button type="button" onClick={onOpen} disabled={busy} aria-label="Mở thiệp" className="book-cover">
            <span className="book-frame" />
            <EnvelopeMark theme={theme} />
            <span className="label">The wedding of</span>
            <span className="mt-4 block font-display text-2xl">
              {data.groomName}
              <span className="my-1 block text-base italic opacity-80">&amp;</span>
              {data.brideName}
            </span>
          </button>
        </div>
      </div>
      <OpenButton deep={deep} busy={busy} onOpen={onOpen}>
        Lật trang
      </OpenButton>
    </div>
  );
}

/* ---------------- Cuộn thư ---------------- */
function ScrollOpening({ data, theme, guest, stage, onOpen, deep }: Inner) {
  const busy = stage !== "closed";
  return (
    <div className="relative flex flex-col items-center px-6">
      <div className={`scr ${busy ? "is-open" : ""}`}>
        <div className="scr-paper">
          <div className="scr-content">
            <EnvelopeMark theme={theme} />
            <Title deep={false} />
            <Names data={data} family={theme.family} className={SCRIPT.includes(theme.family) ? "mt-4 text-4xl" : "mt-4 text-2xl"} />
            <DateLine data={data} className="mt-3 text-base text-inv-muted" />
            <GuestLine guest={guest} className="text-inv-ink" />
          </div>
        </div>
        <span className="scr-rod scr-rod-top" />
        <span className="scr-rod scr-rod-bottom" />
        <button type="button" onClick={onOpen} disabled={busy} aria-label="Mở thiệp" className="env-seal scr-seal font-display text-lg">
          {initials(data.groomName, data.brideName)}
        </button>
      </div>
      <OpenButton deep={deep} busy={busy} onOpen={onOpen}>
        Mở cuộn thư
      </OpenButton>
    </div>
  );
}
