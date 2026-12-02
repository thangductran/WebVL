import "server-only";
import { mapsQuery, mapsSearchUrl, validCoords, type InvitationEvent } from "@/lib/invitation";
import { availableWidths, photoSrc, type PhotoView } from "@/lib/photo-urls";
import { boundPhotos, boundSlots, calendarData, cyclePhotos, type ZlBindingSource } from "./bindings";
import { emptyOverrides, photoIdOf, type ZlOverrides } from "./overrides";
import { loadZlTemplate, type ZlTemplateMeta } from "./store";

/** Dữ liệu thiệp đổ vào mẫu: chữ có liên kết (tên, ngày giờ, địa chỉ, cha mẹ), ảnh album, lịch, đếm ngược, nhạc, RSVP/lời chúc */
export type ZlInvitationData = ZlBindingSource & {
  slug: string;
  musicUrl: string | null;
  rsvpEnabled: boolean;
  wishesEnabled: boolean;
  photos: PhotoView[];
  coverId: string | null;
  /** Ảnh QR ngân hàng nhà trai / nhà gái (/api/qr/…) */
  giftQr?: { groom: string | null; bride: string | null };
};

export type ZlRenderInput = {
  templateId: string;
  overrides?: ZlOverrides;
  /** undefined = xem mẫu gốc (thư viện mẫu admin), form khách không gửi được */
  invitation?: ZlInvitationData;
  guest?: string;
  /** Nạp editor-bridge để admin bấm sửa chữ/ảnh ngay trên thiệp (chỉ trong iframe cùng origin) */
  editor?: boolean;
};

// config.json của mẫu là dữ liệu crawler sinh ra, cấu trúc lỏng
type Json = Record<string, any>;

/** JSON nhúng trong <script> không được đóng thẻ sớm */
function scriptSafeJson(value: unknown) {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll(" ", "\\u2028")
    .replaceAll(" ", "\\u2029");
}

/** Ảnh album cho khối chuyển ảnh: bản 1600px (hoặc bản lớn nhất nếu ảnh gốc nhỏ hơn) */
const albumSrc = (p: PhotoView) => {
  const widths = availableWidths(p.width);
  return photoSrc(p.id, widths.includes(1600) ? 1600 : widths[widths.length - 1]);
};

/** Chữ tìm trên bản đồ: chữ địa chỉ trên thiệp, không có thì "nơi tổ chức, địa chỉ" của sự kiện */
const mapQuery = (text: unknown, event?: InvitationEvent) => {
  const t = typeof text === "string" ? text.trim() : "";
  // Địa chỉ trên thiệp trùng địa chỉ sự kiện (hoặc trống) và sự kiện có toạ độ → tìm theo toạ độ cho đúng điểm
  if (event && validCoords(event.lat, event.lng) && (!t || t.toLowerCase() === event.address.trim().toLowerCase())) return mapsQuery(event);
  return t || [event?.venue, event?.address].map((v) => v?.trim()).filter(Boolean).join(", ");
};

/** Giờ Việt Nam – cùng quy ước với lib/invitation.ts */
const startsAt = (e: InvitationEvent) => `${e.date}T${e.time || "00:00"}:00+07:00`;

function buildConfig(base: Json, input: ZlRenderInput, meta: ZlTemplateMeta): Json {
  const config: Json = structuredClone(base);
  const overrides = input.overrides ?? emptyOverrides();
  const ext: Json = (config.extensions ??= {});
  const inv = input.invitation;

  // Chữ: mẫu → dữ liệu thiệp (liên kết) → sửa tay trên thiệp (ưu tiên cao nhất) → tên khách
  const bound = inv && meta.bindings ? boundSlots(meta.bindings, inv) : {};
  const slots: Json = (ext["x-source-slots"] = { ...ext["x-source-slots"], ...bound, ...overrides.slots });
  if (input.guest) {
    const guest = input.guest;
    for (const id of meta.guestSlots) slots[id] = guest;
    // "TRÂN TRỌNG KÍNH MỜI QUÝ KHÁCH đến" → thay đúng chữ "Quý Khách", giữ kiểu chữ hoa của mẫu (chữ đã sửa tay thì thôi)
    for (const id of meta.guestInline ?? []) {
      if (typeof slots[id] !== "string" || id in overrides.slots) continue;
      slots[id] = slots[id].replace(/quý\s*khách|bạn\s*(và|&)\s*gia\s*đình/i, (m: string) => (m === m.toUpperCase() ? guest.toLocaleUpperCase("vi") : guest));
    }
  }

  // Ảnh: ảnh cưới mẫu → ảnh album của thiệp → ảnh thay tay trên thiệp (ảnh đã xoá khỏi album thì bỏ, không để ảnh vỡ)
  const media: Json = (ext["x-source-media"] ??= {});
  const albumIds = new Set(inv?.photos.map((p) => p.id));
  const mediaOverrides = Object.fromEntries(Object.entries(overrides.media).filter(([, src]) => albumIds.has(photoIdOf(src) ?? "")));
  const photos = inv && meta.photos ? boundPhotos(meta.photos, cyclePhotos(inv.photos, mediaOverrides), inv.coverId) : {};
  for (const [id, src] of Object.entries({ ...photos, ...mediaOverrides })) if (media[id]) media[id] = { ...media[id], src };

  const items: Json = { ...ext["x-image-editor"]?.items };
  for (const [id, item] of Object.entries(overrides.images)) items[id] = { ...items[id], ...item };
  ext["x-image-editor"] = { ...ext["x-image-editor"], items };

  // Phong bì mở đầu: config của mẫu thường tắt (JS ZenLove tự xử lý) → bật để runtime mở khi khách chạm
  config.features = { ...config.features, envelope: { ...config.features?.envelope, enabled: true } };

  if (!inv) return config;

  config.meta = { ...config.meta, title: `Thiệp cưới ${inv.groomName} & ${inv.brideName}` };
  const events = inv.events.filter((e) => e.date);
  if (events.length) {
    config.events = events.map((e, i) => ({
      id: `event-${i + 1}`,
      type: "ceremony",
      title: e.title,
      startsAt: startsAt(e),
      endsAt: null,
      venue: { name: e.venue, address: e.address, mapUrl: mapsSearchUrl(e), ...validCoords(e.lat, e.lng) },
    }));
    config.features = {
      ...config.features,
      countdown: { ...config.features?.countdown, targetEventId: "event-1" },
      rsvp: { ...config.features?.rsvp, eventIds: config.events.map((e: Json) => e.id) },
    };
  }
  if (inv.musicUrl) {
    config.media = { ...config.media, backgroundMusic: { ...config.media?.backgroundMusic, src: inv.musicUrl, title: "Nhạc nền" } };
    // Mẫu không có nhạc mẫu thì config tắt nhạc → bật khi thiệp có nhạc riêng (runtime mới tạo nút nhạc)
    config.features = { ...config.features, music: { ...config.features?.music, enabled: true } };
  }
  // Khối RSVP/lời chúc của mẫu ẩn theo cài đặt thiệp; form luôn gắn API (API tự từ chối khi tắt)
  config.sections = (Array.isArray(config.sections) ? config.sections : []).map((s: Json) =>
    s?.type === "rsvp" ? { ...s, enabled: inv.rsvpEnabled } : s?.type === "wishes" ? { ...s, enabled: inv.wishesEnabled } : s,
  );
  config.features = { ...config.features, rsvp: { ...config.features?.rsvp, enabled: true }, wishes: { ...config.features?.wishes, enabled: true } };
  const main = inv.events[0];
  const introPhoto = inv.photos.find((p) => p.id === inv.coverId) ?? inv.photos[0];
  config["x-webvl"] = {
    rsvpUrl: `/api/thiep/${encodeURIComponent(inv.slug)}/rsvp`,
    wishesUrl: `/api/thiep/${encodeURIComponent(inv.slug)}/wishes`,
    // Lịch tháng của sự kiện chính – public/zl/runtime.js dựng lại lưới lịch
    calendar: calendarData(main, inv.events.slice(1)),
    // Toàn bộ ảnh album (thứ tự album, cover trước) – khối chuyển ảnh / lưới "Xem thêm" / carousel dựng lại theo album
    gallery: [...inv.photos].sort((a, b) => Number(b.id === inv.coverId) - Number(a.id === inv.coverId)).map(albumSrc),
    // Bản đồ thứ i → địa chỉ đang hiện ở ô địa chỉ cạnh bản đồ; không có thì nơi tổ chức sự kiện chính.
    // Ô địa chỉ còn là chữ mẫu (không liên kết form, chưa sửa tay) → theo nơi tổ chức sự kiện chính
    maps: (meta.maps ?? []).map((m) => mapQuery(m.slot && (m.slot in bound || m.slot in overrides.slots) ? slots[m.slot] : "", main)),
    gift: overrides.gift,
    giftQr: inv.giftQr ?? { groom: null, bride: null },
    // Màn chào: tên khách từ link mời (?khach=), không có thì tên mặc định admin nhập
    intro: {
      ...overrides.intro,
      guest: input.guest || overrides.intro.guest,
      couple: [inv.groomName, inv.brideName].filter(Boolean).join(" & "),
      date: main?.date ? main.date.split("-").reverse().join(".") : "",
      photo: introPhoto ? albumSrc(introPhoto) : "",
    },
    // "Thêm vào lịch": sự kiện chính
    event: main?.date ? { title: `Đám cưới ${inv.groomName} & ${inv.brideName}`, startsAt: startsAt(main), place: mapQuery("", main) } : null,
  };
  return config;
}

/** HTML đầy đủ của thiệp (tài liệu riêng – nhúng bằng iframe vì CSS của mẫu là CSS toàn trang). null = không có mẫu */
export async function renderZlCard(input: ZlRenderInput): Promise<string | null> {
  const template = await loadZlTemplate(input.templateId);
  if (!template) return null;
  const id = input.templateId;
  const config = buildConfig(template.config, input, template.meta);
  config.templateId = id;

  let html = template.card({ ...config, config, template: { id }, preview: true });
  html = html.replace(/<base\b[^>]*>/gi, "");
  if (!/^\s*<!doctype/i.test(html)) html = `<!doctype html>${html}`;

  const head = `<base href="/zl/${id}/"><meta name="robots" content="noindex, nofollow">`;
  // CSS khung đặt cuối <head> để thắng CSS bố cục trang của mẫu (cùng độ ưu tiên selector)
  const headEnd = `<link rel="stylesheet" href="/zl/runtime.css">`;
  const body = [
    `<script id="wedding-template-data" type="application/json">${scriptSafeJson(config)}</script>`,
    `<script src="/zl/runtime.js" defer></script>`,
    input.editor ? `<script src="/zl/editor-bridge.js" defer></script>` : "",
  ].join("");
  html = html.replace(/<head\b[^>]*>/i, (m) => `${m}${head}`).replace(/<\/head\s*>/i, () => `${headEnd}</head>`);
  // Hàm thay thế (không dùng chuỗi): nội dung thiệp có thể chứa "$&", "$1"…
  html = /<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, () => `${body}</body>`) : `${html}${body}`;
  return html;
}

/** Trả HTML thiệp: không cache (nội dung đổi ngay khi admin lưu) */
export function htmlResponse(html: string) {
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
