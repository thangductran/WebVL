"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { saveInvitation, setInvitationPublished } from "@/app/actions/invitation";
import { AlbumManager } from "@/components/admin/album-manager";
import { InvitationView } from "@/components/invitation/invitation-view";
import type { InvitationContent, WishView } from "@/lib/invitation";
import type { PhotoView } from "@/lib/photo-urls";
import { ContentForm } from "./content-form";
import { RsvpPanel, WishesPanel, type RsvpRow, type WishRow } from "./guests-panel";
import { MusicField } from "./music-field";
import { SharePanel } from "./share-panel";

type Props = {
  id: string;
  slug: string;
  albumId: string;
  published: boolean;
  content: InvitationContent;
  photos: PhotoView[];
  coverId: string | null;
  musicUrl: string | null;
  rsvps: RsvpRow[];
  wishes: WishRow[];
};

const TABS = [
  ["content", "Nội dung"],
  ["media", "Ảnh & nhạc"],
  ["share", "Chia sẻ · QR"],
  ["rsvp", "Khách xác nhận"],
  ["wishes", "Lời chúc"],
] as const;
type Tab = (typeof TABS)[number][0];

const CONFETTI_COLORS = ["#c9a96e", "#e8b4b8", "#f4d9c6", "#9fb8a0", "#d98c8c", "#ffffff"];
const CONFETTI_MS = 3200;

/** Pháo giấy ăn mừng khi xuất bản (vị trí tính sẵn theo chỉ số – không ngẫu nhiên) */
function Celebration() {
  return (
    <div aria-hidden className="adm-confetti">
      {Array.from({ length: 48 }, (_, i) => {
        const w = 6 + (i % 4) * 2;
        return (
          <span
            key={i}
            style={
              {
                left: `${(i * 37) % 100}%`,
                width: w,
                height: i % 3 === 0 ? w : w * 1.8,
                borderRadius: i % 5 === 0 ? "50%" : 2,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                "--x": `${((i * 53) % 160) - 80}px`,
                "--r": `${((i * 97) % 720) - 360}deg`,
                "--dur": `${1.8 + (i % 7) * 0.18}s`,
                "--delay": `${(i % 12) * 0.05}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

export function InvitationEditor(props: Props) {
  const [tab, setTab] = useState<Tab>("content");
  const [content, setContent] = useState(props.content);
  const [saved, setSaved] = useState(JSON.stringify(props.content));
  const [published, setPublished] = useState(props.published);
  const [photos, setPhotos] = useState(props.photos);
  const [coverId, setCoverId] = useState(props.coverId);
  const [musicUrl, setMusicUrl] = useState(props.musicUrl);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [replay, setReplay] = useState(0);
  const [celebrate, setCelebrate] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(content) !== saved;

  /** Chạy lại màn mở thiệp trong khung xem trước */
  const replayIntro = useCallback(() => {
    frame.current?.scrollTo({ top: 0 });
    setReplay((n) => n + 1);
  }, []);

  // Đổi kiểu mở thiệp → xem ngay hiệu ứng mới
  const opening = content.effects.opening;
  const firstOpening = useRef(opening);
  useEffect(() => {
    if (opening === firstOpening.current) return;
    firstOpening.current = opening;
    replayIntro();
  }, [opening, replayIntro]);

  // Pháo giấy tự gỡ sau khi rơi xong
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setCelebrate(0), CONFETTI_MS);
    return () => clearTimeout(t);
  }, [celebrate]);

  const onPhotos = useCallback((p: PhotoView[], c: string | null) => {
    setPhotos(p);
    setCoverId(c);
  }, []);

  function save() {
    startTransition(async () => {
      const res = await saveInvitation(props.id, content);
      if (res?.error) setStatus({ text: res.error, error: true });
      else {
        setSaved(JSON.stringify(content));
        setStatus({ text: "Đã lưu." });
      }
    });
  }

  function togglePublish() {
    const next = !published;
    if (next && dirty && !confirm("Có thay đổi chưa lưu. Xuất bản bản đã lưu gần nhất?")) return;
    startTransition(async () => {
      await setInvitationPublished(props.id, next);
      setPublished(next);
      if (next) setCelebrate((n) => n + 1);
      setStatus({ text: next ? "Đã xuất bản – khách mở được link." : "Đã chuyển về bản nháp." });
    });
  }

  const preview = {
    ...content,
    slug: props.slug,
    photos,
    cover: photos.find((p) => p.id === coverId) ?? photos[0] ?? null,
    musicUrl,
  };
  const previewWishes: WishView[] = props.wishes.filter((w) => !w.hidden).slice(0, 5);

  return (
    <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0">
        {/* Thanh thao tác */}
        <div className="sticky top-[73px] z-30 -mx-5 flex flex-wrap items-center gap-3 border-b border-line bg-paper/95 px-5 py-3 backdrop-blur md:-mx-0 md:px-0">
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className={`btn-pill cursor-pointer disabled:cursor-default disabled:opacity-40 ${pending ? "adm-shimmer" : ""}`}
          >
            {pending ? "Đang lưu…" : dirty ? "Lưu thay đổi" : "Đã lưu"}
          </button>
          <button
            type="button"
            onClick={togglePublish}
            disabled={pending}
            className={`label cursor-pointer rounded-full border px-5 py-3.5 transition-colors ${
              published ? "border-gold text-gold hover:bg-gold hover:text-paper" : "border-line hover:border-gold hover:text-gold"
            }`}
          >
            {published ? "● Đang xuất bản – Ẩn thiệp" : "Xuất bản"}
          </button>
          {status && (
            <p key={status.text} role="status" className={`adm-in text-sm ${status.error ? "text-red-700" : "text-gold"}`}>
              {status.text}
            </p>
          )}
        </div>

        <nav aria-label="Phần chỉnh sửa" className="label mt-6 flex gap-6 overflow-x-auto border-b border-line">
          {TABS.map(([key, text]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-current={tab === key ? "page" : undefined}
              className="shrink-0 cursor-pointer border-b border-transparent pb-3 uppercase text-muted transition-colors hover:text-ink aria-[current=page]:border-gold aria-[current=page]:text-ink"
            >
              {text}
              {key === "rsvp" && props.rsvps.length > 0 && ` (${props.rsvps.length})`}
              {key === "wishes" && props.wishes.length > 0 && ` (${props.wishes.length})`}
            </button>
          ))}
        </nav>

        <div key={tab} className="adm-in py-8">
          {tab === "content" && <ContentForm value={content} onChange={setContent} />}
          {tab === "media" && (
            <div className="space-y-12">
              <section>
                <h3 className="label text-muted">Ảnh của thiệp</h3>
                <p className="mt-2 text-sm text-muted">Ảnh đặt làm “Cover” hiện ở đầu thiệp; các ảnh còn lại vào album trong thiệp.</p>
                <div className="-mt-6">
                  <AlbumManager albumId={props.albumId} initialPhotos={photos} initialCoverId={coverId} onChange={onPhotos} />
                </div>
              </section>
              <section>
                <h3 className="label mb-4 text-muted">Nhạc nền</h3>
                <MusicField invitationId={props.id} url={musicUrl} onChange={setMusicUrl} />
              </section>
            </div>
          )}
          {tab === "share" && <SharePanel slug={props.slug} published={published} />}
          {tab === "rsvp" && <RsvpPanel invitationId={props.id} initial={props.rsvps} />}
          {tab === "wishes" && <WishesPanel initial={props.wishes} />}
        </div>
      </div>

      {/* Xem trước trên khung điện thoại */}
      <aside className="adm-phone xl:sticky xl:top-[90px]">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <p className="label text-muted">Xem trước {dirty && "· chưa lưu"}</p>
          <button
            type="button"
            onClick={replayIntro}
            className="label group flex cursor-pointer items-center gap-2 rounded-full border border-line px-3.5 py-2 transition-colors hover:border-gold hover:text-gold"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-4 transition-transform duration-500 group-hover:-rotate-180">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Phát lại hiệu ứng
          </button>
        </div>
        <div
          ref={frame}
          className="mx-auto h-[760px] w-[390px] max-w-full overflow-y-auto rounded-[2.2rem] border-[10px] border-ink bg-paper shadow-soft"
        >
          {/* Đổi mẫu → thiệp lật sang mẫu mới; phát lại → dựng lại thiệp từ màn mở */}
          <div key={content.template} className="adm-flip relative min-h-full">
            <InvitationView key={replay} data={preview} wishes={previewWishes} mode="preview" playIntro={replay > 0} />
          </div>
        </div>
      </aside>
      {celebrate > 0 && <Celebration key={celebrate} />}
    </div>
  );
}
