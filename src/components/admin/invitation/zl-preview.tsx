"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { InvitationEvent } from "@/lib/invitation";
import { availableWidths, photoSrc, type PhotoView } from "@/lib/photo-urls";
import type { ZlImageItem, ZlOverrides } from "@/lib/zl/overrides";

const MARKER = "wedding-preview-editor";
const VERSION = 1;
const SLOT_PATH = "extensions.x-source-slots.";

type BridgeMessage = {
  marker: string;
  version: number;
  type: string;
  path?: string;
  value?: string;
  instanceId?: string;
  mediaId?: string;
  file?: File;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  order?: string[];
};

type Props = {
  slug: string;
  templateId: string;
  /** Mẫu của dữ liệu chữ/ảnh/liên kết đang có (đổi mẫu xong, tới khi tải lại trang mới là mẫu mới) */
  dataTemplateId: string;
  albumId: string;
  /** Mẫu đang chọn khác mẫu đã lưu → chỉ xem mẫu gốc, chưa sửa được */
  unsavedTemplate: boolean;
  overrides: ZlOverrides;
  onOverrides: (update: (prev: ZlOverrides) => ZlOverrides) => void;
  onPhotoUploaded: (photo: PhotoView) => void;
  /** Ảnh album của thiệp – hộp "Chọn từ album" khi sửa ảnh trên thiệp */
  photos: PhotoView[];
  /** Loại ảnh của mẫu (background = ảnh nền CSS) – để cập nhật ảnh vừa thay ngay trên thiệp */
  mediaKinds: Record<string, string>;
  /** Chữ của từng slot khi chưa sửa tay: chữ mẫu, hoặc lấy từ form (tên, ngày giờ, địa chỉ…) – đổi form là thiệp đổi ngay */
  baseSlots: Record<string, string>;
  /** Ảnh album của thiệp đặt vào chỗ ảnh cưới mẫu */
  baseMedia: Record<string, string>;
  /** Lịch tháng theo ngày sự kiện chính (lib/zl/bindings.ts calendarData) */
  calendar: unknown;
  /** Sự kiện trong form – đếm ngược trên thiệp chạy theo ngày giờ sự kiện chính */
  events: InvitationEvent[];
  /** Đổi giá trị → tải lại thiệp (sau khi lưu, đổi nhạc) */
  reloadKey: number;
  /** Yêu cầu cuộn thiệp tới một chữ (tab "Chữ trên thiệp" bấm vào ô) – n đổi mỗi lần bấm */
  focus?: { slot: string; n: number } | null;
  /** Admin bấm vào chữ trên thiệp → slot đó */
  onSelectSlot?: (slot: string) => void;
};

const isBridgeMessage = (v: unknown): v is BridgeMessage =>
  Boolean(v) && typeof v === "object" && (v as BridgeMessage).marker === MARKER && (v as BridgeMessage).version === VERSION;

/** Ảnh vừa upload: bản 1600px (hoặc bản lớn nhất nếu ảnh gốc nhỏ hơn) */
const uploadedSrc = (photo: PhotoView) => {
  const widths = availableWidths(photo.width);
  return photoSrc(photo.id, widths.includes(1600) ? 1600 : widths[widths.length - 1]);
};

/** Thiệp mẫu ZenLove trong khung điện thoại; bật sửa thì bấm vào chữ/ảnh trên thiệp để sửa (public/zl/editor-bridge.js) */
export function ZlPreview(props: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [editing, setEditing] = useState(true);
  const [ready, setReady] = useState(false);
  const [localReload, setLocalReload] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  /** Chỗ ảnh (media-NNNN) đang chọn ảnh album thay vào */
  const [picking, setPicking] = useState<string | null>(null);
  const { overrides, onOverrides, onPhotoUploaded, albumId, mediaKinds, baseSlots, baseMedia, calendar, events, focus, onSelectSlot } = props;
  // Bản nháp chỉ gửi khi dữ liệu (slot, ảnh, liên kết) đúng là của mẫu đang hiện trong khung
  const live = ready && !props.unsavedTemplate && props.dataTemplateId === props.templateId;
  const templateRef = useRef(props.templateId);
  templateRef.current = props.templateId;

  const post = useCallback((message: Record<string, unknown>) => {
    frame.current?.contentWindow?.postMessage({ marker: MARKER, version: VERSION, ...message }, location.origin);
  }, []);

  const uploadImage = useCallback(
    async (file: File, mediaId: string) => {
      const forTemplate = templateRef.current;
      setNotice({ text: "Đang tải ảnh lên…" });
      const body = new FormData();
      body.append("files", file);
      try {
        const res = await fetch(`/api/admin/albums/${albumId}/photos`, { method: "POST", body });
        const json = (await res.json()) as { photos?: PhotoView[]; errors?: string[]; error?: string };
        const photo = json.photos?.[0];
        if (!photo) throw new Error(json.errors?.[0] ?? json.error ?? "Không tải được ảnh.");
        onPhotoUploaded(photo);
        // Đổi mẫu trong lúc tải: chỗ ảnh media-NNNN là của mẫu cũ → chỉ thêm ảnh vào album
        if (templateRef.current !== forTemplate) {
          setNotice({ text: "Đã thêm ảnh vào album (mẫu đã đổi nên chưa đặt vào thiệp)." });
          return;
        }
        onOverrides((prev) => ({ ...prev, media: { ...prev.media, [mediaId]: uploadedSrc(photo) } }));
        setNotice({ text: "Đã thay ảnh – nhớ bấm Lưu." });
      } catch (error) {
        setNotice({ text: error instanceof Error ? error.message : "Không tải được ảnh.", error: true });
      }
    },
    [albumId, onOverrides, onPhotoUploaded],
  );

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow || !isBridgeMessage(event.data)) return;
      const m = event.data;
      const setImage = (id: string, patch: ZlImageItem) =>
        onOverrides((prev) => ({ ...prev, images: { ...prev.images, [id]: { ...prev.images[id], ...patch } } }));

      if (m.type === "ready") setReady(true);
      else if (m.type === "select" && m.path?.startsWith(SLOT_PATH)) onSelectSlot?.(m.path.slice(SLOT_PATH.length));
      else if (m.type === "change" && m.path?.startsWith(SLOT_PATH) && typeof m.value === "string") {
        const slot = m.path.slice(SLOT_PATH.length);
        // Cùng giới hạn với server (parseOverrides) – không để "Đã lưu" mà DB cắt bớt chữ
        const value = m.value.slice(0, 2000);
        // Sửa về đúng chữ đang có (mẫu hoặc từ form) → không cần ghi đè, để slot tiếp tục theo form
        onOverrides((prev) => {
          const { [slot]: _, ...rest } = prev.slots;
          return { ...prev, slots: value === baseSlots[slot] ? rest : { ...rest, [slot]: value } };
        });
      } else if (m.type === "image-file" && m.file instanceof File && m.mediaId) void uploadImage(m.file, m.mediaId);
      else if (m.type === "image-pick" && m.mediaId) setPicking(m.mediaId);
      else if (m.type === "image-reset" && m.mediaId) {
        const id = m.mediaId;
        onOverrides((prev) => {
          if (!(id in prev.media)) return prev;
          const { [id]: _, ...media } = prev.media;
          return { ...prev, media };
        });
        setNotice({ text: "Đã dùng lại ảnh gốc của chỗ này – nhớ bấm Lưu." });
      }
      else if (m.type === "image-layout" && m.instanceId) {
        const { x, y, width, height } = m;
        setImage(m.instanceId, Object.fromEntries(Object.entries({ x, y, width, height }).filter(([, v]) => typeof v === "number")));
      } else if (m.type === "image-delete" && m.instanceId) setImage(m.instanceId, { hidden: true });
      else if (m.type === "image-reorder" && Array.isArray(m.order)) {
        // Mẫu FORM: kéo đổi chỗ ảnh trong cùng khối → lưu thứ tự từng ảnh
        const order = m.order.filter((id): id is string => typeof id === "string");
        onOverrides((prev) => {
          const images = { ...prev.images };
          order.forEach((id, index) => (images[id] = { ...images[id], order: index }));
          return { ...prev, images };
        });
      }
    }
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, [onOverrides, uploadImage, baseSlots, onSelectSlot]);

  // Tab "Chữ trên thiệp" bấm vào một ô → thiệp cuộn tới chữ đó, nháy sáng
  useEffect(() => {
    if (live && focus) post({ type: "focus-slot", slot: focus.slot });
  }, [live, focus, post]);

  // Bật/tắt sửa: báo bridge, không tải lại khung (giữ phần đang sửa)
  useEffect(() => {
    if (ready) post({ type: "set-interactive", value: editing });
  }, [ready, editing, post]);

  // Sửa form (tên, ngày giờ, địa chỉ…) hoặc tab "Chữ trên thiệp" → cập nhật ngay trên thiệp.
  // Chỉ slot có trong danh sách chữ (ô lịch/đếm ngược do runtime ghi không nhận bản nháp)
  useEffect(() => {
    if (!live) return;
    const slots = { ...baseSlots };
    for (const [id, value] of Object.entries(overrides.slots)) if (id in baseSlots) slots[id] = value;
    post({ type: "draft-slots", slots });
  }, [live, overrides.slots, baseSlots, post]);

  // Ảnh album / ảnh vừa thay / ảnh đã kéo, đổi cỡ, xoá → hiện ngay. Chỗ ảnh không còn ảnh album (xoá hết ảnh) → tải lại
  // khung để hiện lại ảnh mẫu (bridge chỉ biết thay ảnh, không biết ảnh mẫu ban đầu)
  const postedMedia = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!live) return;
    const all = { ...baseMedia, ...overrides.media };
    const keys = new Set(Object.keys(all));
    if ([...postedMedia.current].some((id) => !keys.has(id))) {
      postedMedia.current = new Set();
      setLocalReload((n) => n + 1);
      return;
    }
    postedMedia.current = keys;
    if (!keys.size && !Object.keys(overrides.images).length) return;
    const media = Object.fromEntries(Object.entries(all).map(([id, src]) => [id, { src, kind: mediaKinds[id] }]));
    post({
      type: "draft-config",
      config: { templateId: props.templateId, extensions: { "x-source-media": media, "x-image-editor": { items: overrides.images } } },
    });
  }, [live, baseMedia, overrides.media, overrides.images, mediaKinds, post, props.templateId]);

  // Đổi ngày sự kiện → lịch tháng dựng lại, đếm ngược theo ngày mới (cùng quy ước giờ Việt Nam với lib/zl/render.ts)
  const calendarKey = JSON.stringify(calendar ?? null);
  useEffect(() => {
    if (live && calendarKey !== "null") post({ type: "draft-calendar", calendar: JSON.parse(calendarKey) });
  }, [live, calendarKey, post]);
  const eventsKey = JSON.stringify(
    events.filter((e) => e.date).map((e, i) => ({ id: `event-${i + 1}`, startsAt: `${e.date}T${e.time || "00:00"}:00+07:00` })),
  );
  useEffect(() => {
    if (live && eventsKey !== "[]") post({ type: "draft-events", events: JSON.parse(eventsKey) });
  }, [live, eventsKey, post]);

  // Sửa màn chào → hiện lại màn chào trên khung xem trước (lần tải đầu runtime tự hiện rồi tự đóng)
  const introKey = JSON.stringify(props.overrides.intro);
  const shownIntro = useRef<string | null>(null);
  useEffect(() => {
    if (!live) return;
    if (shownIntro.current !== null && shownIntro.current !== introKey) post({ type: "draft-intro", intro: JSON.parse(introKey) });
    shownIntro.current = introKey;
  }, [live, introKey, post]);

  const src = props.unsavedTemplate ? `/zl/${props.templateId}/preview` : `/thiep/${props.slug}/card?editor=1`;
  const frameKey = `${src}#${props.reloadKey}#${localReload}`;

  // Thiệp mới nạp: chờ bridge báo "ready". Bridge báo lúc DOM sẵn sàng (có thể trước khi trang này nghe) → hỏi lại ("ping")
  // tới khi có trả lời; không chờ sự kiện load của iframe (chờ cả ảnh, bản đồ nhúng – vài giây)
  useEffect(() => {
    setReady(false);
    postedMedia.current = new Set();
  }, [frameKey]);
  useEffect(() => {
    if (ready) return;
    const timer = setInterval(() => post({ type: "ping" }), 400);
    return () => clearInterval(timer);
  }, [ready, frameKey, post]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <label className="label flex cursor-pointer items-center gap-2 text-muted">
          <input
            type="checkbox"
            checked={editing && !props.unsavedTemplate}
            disabled={props.unsavedTemplate}
            onChange={(e) => setEditing(e.target.checked)}
            className="size-4 accent-gold"
          />
          Bấm để sửa trên thiệp
        </label>
        {notice && (
          <p role="status" className={`text-xs ${notice.error ? "text-red-700" : "text-gold"}`}>
            {notice.text}
          </p>
        )}
      </div>
      {props.unsavedTemplate && (
        <p className="mb-3 rounded-lg bg-surface px-3 py-2 text-xs text-muted">Đang xem mẫu gốc. Bấm Lưu để dùng mẫu này rồi sửa chữ/ảnh.</p>
      )}
      <div className="mx-auto h-[760px] w-[390px] max-w-full overflow-hidden rounded-[2.2rem] border-[10px] border-ink bg-paper shadow-soft">
        <iframe
          key={frameKey}
          ref={frame}
          src={src}
          title="Xem trước thiệp"
          onLoad={() => post({ type: "ping" })}
          className="h-full w-full border-0"
        />
      </div>
      {editing && !props.unsavedTemplate && (
        <p className="mt-3 px-1 text-xs leading-relaxed text-muted">
          Bấm vào chữ để sửa (Enter để xong, Esc để huỷ). Bấm vào ảnh để chọn ảnh đó: thanh dưới thiệp có Chọn từ album, Tải ảnh mới,
          Dùng lại ảnh gốc, Ẩn ảnh; mẫu thiết kế tự do kéo được vị trí, cỡ. Tắt ô trên để thử nút, nhạc, form như khách.
        </p>
      )}
      {picking && (
        <AlbumPicker
          photos={props.photos}
          current={overrides.media[picking]}
          onClose={() => setPicking(null)}
          onPick={(photo) => {
            const id = picking;
            setPicking(null);
            onOverrides((prev) => ({ ...prev, media: { ...prev.media, [id]: uploadedSrc(photo) } }));
            setNotice({ text: "Đã thay ảnh – nhớ bấm Lưu." });
          }}
        />
      )}
    </div>
  );
}

/** Hộp chọn ảnh album đặt vào chỗ ảnh đang chọn trên thiệp */
function AlbumPicker(props: { photos: PhotoView[]; current?: string; onPick: (photo: PhotoView) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [props]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Chọn ảnh từ album" className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center" onClick={props.onClose}>
      <div className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-paper p-5 shadow-soft" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="label">Chọn ảnh từ album</h3>
          <button type="button" onClick={props.onClose} className="label cursor-pointer text-muted hover:text-ink">
            Đóng
          </button>
        </div>
        {props.photos.length ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {props.photos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => props.onPick(photo)}
                aria-pressed={props.current?.includes(photo.id) ?? false}
                className="relative aspect-square cursor-pointer overflow-hidden rounded-lg border-2 border-transparent transition-colors hover:border-gold aria-pressed:border-gold"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoSrc(photo.id, 480)} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Album chưa có ảnh. Dùng “Tải ảnh mới” trên thiệp hoặc tab Album để thêm ảnh.</p>
        )}
      </div>
    </div>
  );
}
