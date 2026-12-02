"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties } from "react";
import { saveInvitation, setInvitationPublished } from "@/app/actions/invitation";
import { AlbumManager } from "@/components/admin/album-manager";
import { InvitationView } from "@/components/invitation/invitation-view";
import type { InvitationContent, WishView } from "@/lib/invitation";
import type { PhotoView } from "@/lib/photo-urls";
import type { Permission } from "@/lib/permissions";
import { boundPhotos, boundSlots, calendarData, cyclePhotos, type ZlBinding } from "@/lib/zl/bindings";
import { emptyOverrides, MAX_GIFT_CHARS, overridesKey, photoIdOf, zlTemplateId, type ZlOverrides } from "@/lib/zl/overrides";
import { ContentForm, type ZlFormInfo, type ZlTemplateOption } from "./content-form";
import { RsvpPanel, WishesPanel, type RsvpRow, type WishRow } from "./guests-panel";
import { MusicField } from "./music-field";
import { SharePanel } from "./share-panel";
import { ZlPreview } from "./zl-preview";
import { GiftQrField } from "./gift-qr-field";
import { IntroField } from "./intro-field";
import { ZlSlotsPanel, type ZlSlot } from "./zl-slots-panel";

/** Thiệp dùng mẫu ZenLove: dữ liệu mẫu (của mẫu đã lưu) + phần đã sửa trên thiệp */
export type ZlEditorData = {
  /** Mẫu của dữ liệu dưới đây (mẫu đã lưu lúc tải trang) */
  templateId: string;
  templates: ZlTemplateOption[];
  slots: ZlSlot[];
  guestSlots: string[];
  mediaKinds: Record<string, string>;
  overrides: ZlOverrides;
  /** Slot → mẫu chữ lấy từ form (tên, ngày giờ, địa chỉ, cha mẹ) */
  bindings: Record<string, ZlBinding>;
  /** Ảnh cưới mẫu → ảnh album của thiệp */
  photoSlots: string[];
  /** Ảnh QR ngân hàng nhà trai / nhà gái (lưu ngay khi tải lên) */
  giftQr: { groom: string | null; bride: string | null };
  /** Mẫu dùng những trường nào của form Nội dung */
  form: ZlFormInfo;
};

type Props = {
  /** Quyền của người đang chỉnh sửa (UI ẩn/khoá; server vẫn kiểm tra lại) */
  permissions: readonly Permission[];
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
  zl?: ZlEditorData;
};

const TABS = [
  ["content", "Nội dung"],
  ["slots", "Chữ trên thiệp"],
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
  const canEdit = props.permissions.includes("edit");
  const canDelete = props.permissions.includes("delete");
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
  const router = useRouter();
  const zl = props.zl;
  const [overrides, setOverrides] = useState(zl?.overrides ?? emptyOverrides());
  const [savedOverrides, setSavedOverrides] = useState(overridesKey(zl?.overrides ?? emptyOverrides()));
  const [savedTemplate, setSavedTemplate] = useState(props.content.template);
  const [reloadKey, setReloadKey] = useState(0);
  const [giftQr, setGiftQr] = useState(zl?.giftQr ?? { groom: null, bride: null });
  // Ảnh QR lưu ngay trên máy chủ → tải lại thiệp để thấy QR mới
  const changeGiftQr = (side: "groom" | "bride", url: string | null) => {
    setGiftQr((prev) => ({ ...prev, [side]: url }));
    setReloadKey((n) => n + 1);
  };
  // Danh sách chữ ↔ khung thiệp: bấm ô → thiệp cuộn tới; bấm chữ trên thiệp → danh sách nhảy tới ô đó
  const [focus, setFocus] = useState<{ slot: string; n: number } | null>(null);
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const focusSlot = useCallback((slot: string, reveal?: boolean) => {
    setFocus((prev) => ({ slot, n: (prev?.n ?? 0) + 1 }));
    // Màn hình nhỏ chỉ có một cột → bấm "◎" mở khung xem trước để thấy chỗ đó
    if (reveal && window.matchMedia("(max-width: 1279px)").matches) setMobileView("preview");
  }, []);
  // Màn hình nhỏ: một cột – chuyển giữa phần sửa và khung xem trước
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const dirty = JSON.stringify(content) !== saved || (zl !== undefined && overridesKey(overrides) !== savedOverrides);
  // Thiệp mẫu ZenLove: chữ/ảnh/lịch tính ngay từ form → khung xem trước đổi theo khi gõ, chưa cần lưu
  const slotSamples = useMemo(() => Object.fromEntries((zl?.slots ?? []).map((s) => [s.id, s.sample])), [zl?.slots]);
  const { groomName, brideName, groomFamily, brideFamily, events } = content;
  const baseSlots = useMemo(
    () => ({ ...slotSamples, ...(zl ? boundSlots(zl.bindings, { groomName, brideName, groomFamily, brideFamily, events }) : {}) }),
    [slotSamples, zl, groomName, brideName, groomFamily, brideFamily, events],
  );
  // Ảnh đang dùng cho "Thay ảnh" không xoay vòng vào các chỗ ảnh khác
  const baseMedia = useMemo(
    () => (zl ? boundPhotos(zl.photoSlots, cyclePhotos(photos, overrides.media), coverId) : {}),
    [zl, photos, coverId, overrides.media],
  );
  const calendar = useMemo(() => calendarData(events[0], events.slice(1)), [events]);
  // Nhạc tải lên/xoá được lưu ngay → tải lại thiệp để nghe nhạc mới
  const firstMusic = useRef(musicUrl);
  useEffect(() => {
    if (musicUrl === firstMusic.current) return;
    firstMusic.current = musicUrl;
    setReloadKey((n) => n + 1);
  }, [musicUrl]);
  const zlId = zlTemplateId(content.template);

  /** Đổi mẫu ZenLove: chữ/ảnh đã sửa thuộc mẫu cũ (slot theo vị trí) → bỏ */
  function changeContent(next: InvitationContent) {
    if (zl && next.template !== content.template) {
      const edited = Object.keys(overrides.slots).length + Object.keys(overrides.media).length + Object.keys(overrides.images).length;
      if (edited && !confirm("Đổi mẫu sẽ bỏ toàn bộ chữ/ảnh đã sửa trên thiệp. Tiếp tục?")) return;
      // Thông tin mừng cưới, màn chào không thuộc mẫu nào → giữ khi đổi mẫu
      setOverrides(next.template === savedTemplate ? JSON.parse(savedOverrides) : { ...emptyOverrides(), gift: overrides.gift, intro: overrides.intro });
    }
    setContent(next);
  }

  // Ảnh tải lên từ "Thay ảnh" vào album → dựng lại khung quản lý album (state riêng của AlbumManager)
  const [albumVersion, setAlbumVersion] = useState(0);
  const onPhotoUploaded = useCallback((photo: PhotoView) => {
    setPhotos((prev) => [...prev, photo]);
    setAlbumVersion((n) => n + 1);
  }, []);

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
    // Ảnh đã xoá khỏi album → bỏ chỗ "Thay ảnh" đang dùng ảnh đó (không để ảnh vỡ trên thiệp)
    const ids = new Set(p.map((photo) => photo.id));
    setOverrides((prev) => {
      const media = Object.fromEntries(Object.entries(prev.media).filter(([, src]) => ids.has(photoIdOf(src) ?? "")));
      return Object.keys(media).length === Object.keys(prev.media).length ? prev : { ...prev, media };
    });
  }, []);

  function save() {
    startTransition(async () => {
      const res = await saveInvitation(props.id, content, zl ? overrides : undefined);
      if (res?.error) setStatus({ text: res.error, error: true });
      else {
        // Tên/sự kiện/mẫu đổi → dựng lại thiệp mẫu ZenLove; đổi mẫu → tải lại danh sách chữ của mẫu mới
        if (zl && JSON.stringify(content) !== saved) setReloadKey((n) => n + 1);
        if (zl && content.template !== savedTemplate) router.refresh();
        setSaved(JSON.stringify(content));
        setSavedOverrides(overridesKey(overrides));
        setSavedTemplate(content.template);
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
      <div className={`min-w-0 ${mobileView === "preview" ? "max-xl:hidden" : ""}`}>
        {/* Thanh thao tác */}
        <div className="sticky top-[73px] z-30 -mx-5 flex flex-wrap items-center gap-3 border-b border-line bg-paper/95 px-5 py-3 backdrop-blur md:-mx-0 md:px-0">
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty || !canEdit}
            className={`btn-pill cursor-pointer disabled:cursor-default disabled:opacity-40 ${pending ? "adm-shimmer" : ""}`}
          >
            {pending ? "Đang lưu…" : dirty ? "Lưu thay đổi" : "Đã lưu"}
          </button>
          <button
            type="button"
            onClick={togglePublish}
            disabled={pending || !canEdit}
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
          {TABS.filter(([key]) => key !== "slots" || zl).map(([key, text]) => (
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
          {tab === "content" && (
            <ContentForm
              value={content}
              onChange={changeContent}
              zlTemplates={zl?.templates}
              zlInfo={zl && content.template === savedTemplate ? zl.form : undefined}
            />
          )}
          {tab === "slots" &&
            zl &&
            (content.template === savedTemplate ? (
              <div className="space-y-8">
                <IntroField value={overrides.intro} onChange={(intro) => setOverrides((prev) => ({ ...prev, intro }))} />
                <section className="space-y-4 rounded-xl border border-line p-4">
                  <h3 className="label">Mừng cưới</h3>
                  <p className="text-sm text-muted">
                    Tải ảnh mã QR ngân hàng (chụp từ ứng dụng ngân hàng) thay cho số tài khoản: QR hiện ở mục tài khoản Nhà trai/Nhà gái, hộp
                    QR và nút “Gửi quà mừng cưới” trên thiệp. Ảnh lưu ngay, không cần bấm Lưu.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["groom", "bride"] as const).map((side) => (
                      <GiftQrField
                        key={side}
                        invitationId={props.id}
                        side={side}
                        url={giftQr[side]}
                        canRemove={canDelete}
                        onChange={(url) => changeGiftQr(side, url)}
                      />
                    ))}
                  </div>
                  <label className="block">
                    <span className="label text-muted">Ghi chú mừng cưới (không bắt buộc)</span>
                    <span className="mt-1 block text-sm text-muted">
                      Chữ hiện cùng mã QR khi khách bấm “Gửi quà mừng cưới” (ngân hàng, số tài khoản, chủ tài khoản – mỗi dòng một ý). Không có QR
                      và để trống thì ẩn nút.
                    </span>
                    <textarea
                      value={overrides.gift}
                      rows={4}
                      maxLength={MAX_GIFT_CHARS}
                      placeholder={"Nhà trai: Vietcombank 0123456789 – Nguyễn Văn A\nNhà gái: Techcombank 9876543210 – Trần Thị B"}
                      onChange={(e) => {
                        const gift = e.target.value;
                        setOverrides((prev) => ({ ...prev, gift }));
                      }}
                      className="mt-2 block w-full rounded-lg border border-line bg-card px-3 py-2 text-[15px] leading-snug outline-none transition-colors focus:border-gold"
                    />
                  </label>
                </section>
                <ZlSlotsPanel
                  slots={zl.slots}
                  guestSlots={zl.guestSlots}
                  bindings={zl.bindings}
                  base={baseSlots}
                  values={overrides.slots}
                  onChange={(slot, value) =>
                    setOverrides((prev) => {
                      const { [slot]: _, ...rest } = prev.slots;
                      return { ...prev, slots: value === undefined ? rest : { ...rest, [slot]: value } };
                    })
                  }
                  onFocusSlot={focusSlot}
                  activeSlot={activeSlot}
                />
              </div>
            ) : (
              <p className="text-sm text-muted">Bấm “Lưu thay đổi” để dùng mẫu mới rồi sửa chữ trên thiệp.</p>
            ))}
          {tab === "media" && (
            <div className="space-y-12">
              <section>
                <h3 className="label text-muted">Ảnh của thiệp</h3>
                <p className="mt-2 text-sm text-muted">
                  {zl
                    ? "Ảnh tải lên khi bấm “Thay ảnh” trên thiệp cũng nằm trong album này. Ảnh “Cover” là ảnh xem trước khi chia sẻ link."
                    : "Ảnh đặt làm “Cover” hiện ở đầu thiệp; các ảnh còn lại vào album trong thiệp."}
                </p>
                <div className="-mt-6">
                  <AlbumManager key={albumVersion} albumId={props.albumId} permissions={props.permissions} initialPhotos={photos} initialCoverId={coverId} onChange={onPhotos} />
                </div>
              </section>
              <section>
                <h3 className="label mb-4 text-muted">Nhạc nền</h3>
                <MusicField invitationId={props.id} url={musicUrl} onChange={setMusicUrl} canCreate={props.permissions.includes("create")} canDelete={canDelete} />
              </section>
            </div>
          )}
          {tab === "share" && <SharePanel slug={props.slug} published={published} />}
          {tab === "rsvp" && <RsvpPanel invitationId={props.id} initial={props.rsvps} canDelete={canDelete} />}
          {tab === "wishes" && <WishesPanel initial={props.wishes} canEdit={canEdit} canDelete={canDelete} />}
        </div>
      </div>

      {/* Xem trước trên khung điện thoại */}
      {zl && zlId ? (
        <aside className={`adm-phone xl:sticky xl:top-[90px] ${mobileView === "edit" ? "max-xl:hidden" : ""}`}>
          <p className="label mb-3 px-1 text-muted">Xem trước {dirty && "· chưa lưu"}</p>
          <ZlPreview
            slug={props.slug}
            templateId={zlId}
            dataTemplateId={zl.templateId}
            albumId={props.albumId}
            unsavedTemplate={content.template !== savedTemplate}
            overrides={overrides}
            onOverrides={setOverrides}
            onPhotoUploaded={onPhotoUploaded}
            photos={photos}
            mediaKinds={zl.mediaKinds}
            baseSlots={baseSlots}
            baseMedia={baseMedia}
            calendar={calendar}
            events={events}
            reloadKey={reloadKey}
            focus={focus}
            onSelectSlot={setActiveSlot}
          />
        </aside>
      ) : (
        <aside className={`adm-phone xl:sticky xl:top-[90px] ${mobileView === "edit" ? "max-xl:hidden" : ""}`}>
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
      )}
      {/* Màn hình nhỏ: nút chuyển nhanh giữa phần sửa và khung xem trước (thiệp đang sửa vẫn giữ trong khung) */}
      <button
        type="button"
        onClick={() => {
          setMobileView((v) => (v === "edit" ? "preview" : "edit"));
          window.scrollTo({ top: 0 });
        }}
        className="btn-pill fixed right-4 bottom-4 z-40 cursor-pointer shadow-soft xl:hidden"
      >
        {mobileView === "edit" ? `Xem trước${dirty ? " ·" : ""}` : "← Sửa thiệp"}
      </button>
      {celebrate > 0 && <Celebration key={celebrate} />}
    </div>
  );
}
