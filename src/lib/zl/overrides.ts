// Mẫu ZenLove (thư mục STORAGE_DIR/zl-templates, nhập bằng scripts/zl-import.mjs). Dùng được ở cả client và server.
// Thiệp dùng mẫu này lưu `template = "zl:<id mẫu>"`; nội dung sửa trên thiệp lưu ở cột Invitation.templateData.

export const ZL_PREFIX = "zl:";
export const ZL_ID_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;

export const isZlTemplate = (template: string) => template.startsWith(ZL_PREFIX) && ZL_ID_RE.test(template.slice(ZL_PREFIX.length));
export const zlTemplateId = (template: string) => (isZlTemplate(template) ? template.slice(ZL_PREFIX.length) : null);

/** Vị trí/kích thước ảnh kéo thả trên thiệp CANVAS; order = thứ tự ảnh kéo đổi chỗ (mẫu FORM); hidden = đã xoá khỏi thiệp */
export type ZlImageItem = { x?: number; y?: number; width?: number; height?: number; order?: number; hidden?: boolean };

/** Phần admin sửa trên một thiệp – chỉ ghi đè, phần còn lại lấy từ mẫu */
export type ZlOverrides = {
  /** text-0001 → chữ mới */
  slots: Record<string, string>;
  /** media-0001 → ảnh của thiệp (/api/photos/<id>/<size>) */
  media: Record<string, string>;
  /** image-0001 (data-wedding-media-instance) → vị trí/kích thước */
  images: Record<string, ZlImageItem>;
  /** Thông tin mừng cưới (ngân hàng, số tài khoản…) – nút "Gửi quà mừng cưới" mở hộp hiện nội dung này; trống = ẩn nút */
  gift: string;
  /** Màn chào trước thiệp ("Trân trọng kính mời <tên khách>") – mọi mẫu */
  intro: ZlIntro;
};

export const INTRO_STYLES = ["classic", "light", "photo"] as const;
export type ZlIntroStyle = (typeof INTRO_STYLES)[number];
export type ZlIntro = { enabled: boolean; style: ZlIntroStyle; title: string; guest: string; message: string; button: string };
export const defaultIntro = (): ZlIntro => ({
  enabled: true,
  style: "classic",
  title: "Trân trọng kính mời",
  guest: "Quý khách",
  message: "Đến dự lễ thành hôn của chúng tôi",
  button: "Mở thiệp",
});
export const INTRO_LIMITS = { title: 80, guest: 80, message: 300, button: 30 } as const;

export const SLOT_ID_RE = /^text-\d{4}$/;
export const MEDIA_ID_RE = /^(bg-)?media-\d{4}$/;
const INSTANCE_ID_RE = /^[a-z]+-\d{4}$/;
const PHOTO_URL_RE = /^\/api\/photos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(480|960|1600|2400)$/;
const MAX_SLOT_CHARS = 2000;
const MAX_ENTRIES = 600;

export const emptyOverrides = (): ZlOverrides => ({ slots: {}, media: {}, images: {}, gift: "", intro: defaultIntro() });
export const MAX_GIFT_CHARS = 1000;

const entries = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v).slice(0, MAX_ENTRIES) : []);
const coord = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(-5000, Math.min(5000, v))) : undefined);
const size = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(Math.min(5000, v)) : undefined);
const order = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1000 ? v : undefined);

/** Id ảnh album trong URL ảnh đã thay ("/api/photos/<id>/1600") */
export const photoIdOf = (src: string) => /^\/api\/photos\/([0-9a-f-]{36})\//.exec(src)?.[1] ?? null;

/** JSON có khoá xếp theo thứ tự – so sánh "đã lưu chưa" không phụ thuộc thứ tự sửa */
export const overridesKey = (o: ZlOverrides) =>
  JSON.stringify(o, (_, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v,
  );

/** Kiểm tra dữ liệu admin gửi lên: khoá sai định dạng hoặc giá trị lạ bị bỏ, không báo lỗi */
export function parseOverrides(raw: unknown): ZlOverrides {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = emptyOverrides();
  for (const [key, value] of entries(r.slots)) {
    if (SLOT_ID_RE.test(key) && typeof value === "string") out.slots[key] = value.replace(/\r\n?/g, "\n").slice(0, MAX_SLOT_CHARS);
  }
  for (const [key, value] of entries(r.media)) {
    if (MEDIA_ID_RE.test(key) && typeof value === "string" && PHOTO_URL_RE.test(value)) out.media[key] = value;
  }
  for (const [key, value] of entries(r.images)) {
    if (!INSTANCE_ID_RE.test(key) || !value || typeof value !== "object") continue;
    const v = value as Record<string, unknown>;
    const item: ZlImageItem = { x: coord(v.x), y: coord(v.y), width: size(v.width), height: size(v.height), order: order(v.order) };
    if (v.hidden === true) item.hidden = true;
    const clean = Object.fromEntries(Object.entries(item).filter(([, x]) => x !== undefined)) as ZlImageItem;
    if (Object.keys(clean).length) out.images[key] = clean;
  }
  if (typeof r.gift === "string") out.gift = r.gift.replace(/\r\n?/g, "\n").trim().slice(0, MAX_GIFT_CHARS);
  out.intro = parseIntro(r.intro);
  return out;
}

/** Màn chào: thiếu trường → mặc định (thiệp cũ chưa lưu intro vẫn có màn chào) */
export function parseIntro(raw: unknown): ZlIntro {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const intro = defaultIntro();
  if (typeof r.enabled === "boolean") intro.enabled = r.enabled;
  if (INTRO_STYLES.includes(r.style as ZlIntroStyle)) intro.style = r.style as ZlIntroStyle;
  for (const key of Object.keys(INTRO_LIMITS) as (keyof typeof INTRO_LIMITS)[]) {
    const value = r[key];
    if (typeof value === "string") intro[key] = value.replace(/\r\n?/g, "\n").trim().slice(0, INTRO_LIMITS[key]);
  }
  return intro;
}

export function parseOverridesJson(json: string): ZlOverrides {
  try {
    return parseOverrides(JSON.parse(json));
  } catch {
    return emptyOverrides();
  }
}
