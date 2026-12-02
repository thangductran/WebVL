// Dùng được ở cả client và server: kiểu dữ liệu, mẫu thiệp, xử lý ngày giờ, kiểm tra dữ liệu nhập.
import type { PhotoView } from "./photo-urls";
import { isZlTemplate } from "./zl/overrides";

/** Phong cách = bố cục + hoạ tiết (components/invitation/families.tsx); mỗi phong cách có nhiều bảng màu. */
export type Family =
  | "minimal"
  | "traditional"
  | "floral"
  | "baroque"
  | "porcelain"
  | "royal"
  | "watercolor"
  | "vintage"
  | "playful"
  | "botanical"
  | "cinema"
  | "lantern"
  | "riviera";

/** Phong cách có phần đầu thiệp nền đậm (màn "Mở thiệp" và ô màu trong trình chọn mẫu dùng màu đậm) */
export const DEEP_FAMILIES: Family[] = ["traditional", "baroque", "royal", "cinema", "lantern"];

/** Hoa vẽ cho phong cách Màu nước */
export type Flower = "sunflower" | "dried" | "sakura" | "leaf" | "rose";

export type TemplateId = string;

export type TemplateTheme = {
  id: TemplateId;
  family: Family;
  /** Tên phong cách (nhóm trong trình chọn mẫu) */
  group: string;
  /** Tên bản màu */
  name: string;
  description: string;
  /** Màu nhấn mặc định – admin có thể đổi */
  accent: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  /** Nền đậm của phần đầu thiệp (Truyền thống, Châu Âu, Hoàng gia) */
  deep: string;
  /** Chữ trên nền đậm */
  onDeep: string;
  /** Màu hoạ tiết kim loại / khung */
  gold: string;
  /** Hai màu loang (Màu nước) */
  wash: [string, string];
  flower?: Flower;
  /** Ảnh đầu thiệp đen trắng (Điện ảnh – Đen trắng) */
  mono?: boolean;
};

type Palette = Omit<TemplateTheme, "id" | "family" | "group" | "name" | "description" | "wash" | "deep" | "onDeep" | "gold"> &
  Partial<Pick<TemplateTheme, "wash" | "deep" | "onDeep" | "gold">>;

function family(
  fam: Family,
  group: string,
  description: string,
  base: Palette,
  variants: { id: string; name: string; patch: Partial<TemplateTheme> }[],
): TemplateTheme[] {
  return variants.map(({ id, name, patch }) => ({
    deep: base.accent,
    onDeep: "#fdf6e6",
    gold: base.accent,
    wash: [base.bg, base.surface],
    ...base,
    ...patch,
    id,
    family: fam,
    group,
    name,
    description,
  }));
}

export const TEMPLATES: readonly TemplateTheme[] = [
  // Ba mẫu đầu tiên – giữ nguyên id để thiệp đã tạo không đổi giao diện
  ...family("minimal", "Tối giản", "Nền ngà, chữ serif thanh mảnh, nhiều khoảng trắng", {
    accent: "#876a34", bg: "#fbf8f3", surface: "#ffffff", ink: "#1f1c19", muted: "#6f675e",
  }, [{ id: "minimal", name: "Ngà vàng", patch: {} }]),

  ...family("traditional", "Truyền thống", "Chữ Song Hỷ, khung vòm, nền đỏ phần đầu thiệp", {
    accent: "#a5281f", bg: "#fbf3e6", surface: "#fffaf1", ink: "#3a1512", muted: "#7a564c",
    deep: "#a5281f", onDeep: "#fdf3dc", gold: "#f3cf7a",
  }, [
    { id: "traditional", name: "Đỏ son", patch: {} },
    { id: "traditional-deep", name: "Đỏ đậm", patch: { accent: "#7e1a16", deep: "#6e1512", gold: "#e9c46a" } },
  ]),

  ...family("floral", "Hoa lá", "Nhành lá vẽ mảnh, chữ viết tay, khung oval", {
    accent: "#5b7650", bg: "#f5f7f1", surface: "#ffffff", ink: "#23301f", muted: "#5f6b59",
  }, [
    { id: "floral", name: "Xanh lá", patch: {} },
    { id: "floral-blue", name: "Xanh lam", patch: { accent: "#46679a", bg: "#f3f6fa", ink: "#1e2a3b", muted: "#5b6678" } },
  ]),

  ...family("baroque", "Châu Âu cổ điển", "Nền hoa văn damask, khung vàng góc uốn lượn", {
    accent: "#7a1d2a", bg: "#f8f3ea", surface: "#fffdf8", ink: "#2a2118", muted: "#6b5f50",
    deep: "#5c1520", onDeep: "#f6e7c1", gold: "#c9a24f",
  }, [
    { id: "baroque-ruby", name: "Đỏ rượu", patch: {} },
    { id: "baroque-emerald", name: "Xanh ngọc", patch: { accent: "#1f5a46", deep: "#123a2e" } },
    { id: "baroque-navy", name: "Lam đêm", patch: { accent: "#1f3563", deep: "#14213d" } },
    { id: "baroque-ivory", name: "Ngà", patch: { accent: "#7d5f28", deep: "#efe4cf", onDeep: "#3a2d1c", gold: "#a8823a" } },
    { id: "baroque-noir", name: "Đen vàng", patch: { accent: "#8a6a2c", deep: "#1b1714", onDeep: "#f3e6c4", gold: "#cfa957" } },
  ]),

  ...family("porcelain", "Men sứ", "Vòng hoa văn men sứ quanh ảnh tròn, dải sóng mây", {
    accent: "#1f4e9c", bg: "#fbf8f1", surface: "#ffffff", ink: "#1f2433", muted: "#5d6273",
  }, [
    { id: "porcelain-cobalt", name: "Lam", patch: {} },
    { id: "porcelain-ruby", name: "Đỏ", patch: { accent: "#a12a2a" } },
    { id: "porcelain-bronze", name: "Nâu đồng", patch: { accent: "#83552a" } },
    { id: "porcelain-rose", name: "Hồng", patch: { accent: "#a8405f" } },
    { id: "porcelain-olive", name: "Ô liu", patch: { accent: "#56622f" } },
  ]),

  ...family("royal", "Hoàng gia", "Nền màu đậm, khung vàng đôi, huy hiệu trang trí", {
    accent: "#8c1c24", bg: "#f7f2e8", surface: "#fffdf7", ink: "#251d14", muted: "#6b5f50",
    deep: "#6d0f1a", onDeep: "#f8ecd0", gold: "#d4af5f",
  }, [
    { id: "royal-ruby", name: "Đỏ", patch: {} },
    { id: "royal-emerald", name: "Xanh lục", patch: { accent: "#1d5c43", deep: "#0f3b2c" } },
    { id: "royal-navy", name: "Lam", patch: { accent: "#24407a", deep: "#172a4f" } },
    { id: "royal-violet", name: "Tím", patch: { accent: "#5b2d70", deep: "#3b1c4a" } },
  ]),

  ...family("watercolor", "Màu nước", "Vệt màu nước loang, hoa vẽ tay, ảnh khung polaroid", {
    accent: "#8a5a12", bg: "#fdfaf4", surface: "#ffffff", ink: "#2d2a26", muted: "#68625a",
  }, [
    { id: "watercolor-sunflower", name: "Hướng dương", patch: { wash: ["#f6d365", "#d7e3b5"], flower: "sunflower" } },
    { id: "watercolor-dried", name: "Hoa khô cam", patch: { accent: "#a34f28", wash: ["#f2c7a5", "#eadbc1"], flower: "dried" } },
    { id: "watercolor-sakura", name: "Anh đào", patch: { accent: "#b04a6c", wash: ["#f7cad6", "#fde4ea"], flower: "sakura" } },
    { id: "watercolor-sage", name: "Lá xanh", patch: { accent: "#55684a", wash: ["#cfdcc3", "#efe6d2"], flower: "leaf" } },
    { id: "watercolor-blush", name: "Hồng boho", patch: { accent: "#a8505b", wash: ["#f4c9c9", "#f6e3d6"], flower: "rose" } },
    { id: "watercolor-mocha", name: "Nâu mocha", patch: { accent: "#7f523d", wash: ["#e5cbb7", "#f1e3d3"], flower: "rose" } },
    { id: "watercolor-terracotta", name: "Đất nung", patch: { accent: "#b0582f", wash: ["#efb98f", "#f4dcc3"], flower: "dried" } },
  ]),

  ...family("vintage", "Giấy xưa", "Nền giấy kem có vân, tem tròn, ảnh dán băng keo", {
    accent: "#9d2a22", bg: "#f4ecdc", surface: "#fbf5e8", ink: "#3b2a20", muted: "#6a5848",
  }, [{ id: "vintage-red", name: "Đỏ", patch: {} }]),

  ...family("playful", "Dễ thương", "Tim và hoa giấy, khung ảnh bo tròn, chữ viết tay", {
    accent: "#c63a3a", bg: "#fff6f4", surface: "#ffffff", ink: "#3a2326", muted: "#765c5f",
    wash: ["#ffd9d4", "#ffe9c7"],
  }, [{ id: "playful-red", name: "Đỏ", patch: {} }]),

  ...family("botanical", "Hoa cỏ xanh", "Vòng hoa dại vẽ nét nở dần và đung đưa, ảnh khung vòm, chữ viết tay", {
    accent: "#3f5f9a", bg: "#f5f7fb", surface: "#ffffff", ink: "#1d2638", muted: "#5a6478",
  }, [
    { id: "botanical-blue", name: "Xanh lam", patch: {} },
    { id: "botanical-mist", name: "Xanh khói", patch: { accent: "#56708a", bg: "#f4f6f7", ink: "#1f2a33" } },
    { id: "botanical-lavender", name: "Oải hương", patch: { accent: "#6b5a98", bg: "#f7f5fb", ink: "#2a2338" } },
    { id: "botanical-sage", name: "Xanh rêu", patch: { accent: "#4f6b58", bg: "#f4f7f3", ink: "#1f2b22" } },
  ]),

  ...family("cinema", "Điện ảnh", "Nền tối như rạp phim, dải phim chạy hai bên, đếm ngược 3-2-1 trước khi ảnh hiện, vé xem phim", {
    accent: "#8a6d3b", bg: "#f6f3ee", surface: "#ffffff", ink: "#1c1a17", muted: "#68625a",
    deep: "#141210", onDeep: "#efe6d4", gold: "#d8bf8a",
  }, [
    { id: "cinema-noir", name: "Đen trắng", patch: { accent: "#5d5850", gold: "#e6dfd2", mono: true } },
    { id: "cinema-sepia", name: "Sepia", patch: { accent: "#7a5f31", deep: "#2a1d13", gold: "#dcb57a" } },
    { id: "cinema-velvet", name: "Đỏ nhung", patch: { accent: "#8c1d2b", deep: "#3a0b13", gold: "#e3c27f" } },
    { id: "cinema-midnight", name: "Xanh đêm", patch: { accent: "#3a5277", deep: "#0f1a2b", gold: "#c9d6ea" } },
  ]),

  ...family("lantern", "Song hỷ đèn lồng", "Đèn lồng đung đưa, vòng mây quanh chữ Song Hỷ, mây lành trôi, ảnh khung tròn cửa trăng", {
    accent: "#b3201d", bg: "#fdf5ea", surface: "#fffaf2", ink: "#3a1210", muted: "#7a564c",
    deep: "#a51b18", onDeep: "#fff1d6", gold: "#f2c464",
  }, [
    { id: "lantern-red", name: "Đỏ son", patch: {} },
    { id: "lantern-deep", name: "Đỏ đậm", patch: { accent: "#7d1015", deep: "#6a0d12", gold: "#e8bd5c" } },
    { id: "lantern-peach", name: "Hồng đào", patch: { accent: "#b8435a", deep: "#b23a52", gold: "#ffd78a" } },
  ]),

  ...family("riviera", "Địa Trung Hải", "Viền gạch men hoạ tiết, mái hiên kẻ sọc lay nhẹ, cổng vòm trắng, cành chanh", {
    accent: "#1f4f8f", bg: "#f7f8fa", surface: "#ffffff", ink: "#16243a", muted: "#56637a", gold: "#e6b422",
  }, [
    { id: "riviera-blue", name: "Lam biển", patch: {} },
    { id: "riviera-teal", name: "Xanh ngọc", patch: { accent: "#1d6b72", ink: "#13302f" } },
    { id: "riviera-terracotta", name: "Đất nung", patch: { accent: "#b0532c", ink: "#3a1d12", gold: "#6f8f3a" } },
  ]),
];

export function getTemplate(id: string) {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

/** Các phong cách theo thứ tự hiển thị, kèm các bản màu */
export function templateGroups() {
  const groups = new Map<string, TemplateTheme[]>();
  for (const t of TEMPLATES) groups.set(t.group, [...(groups.get(t.group) ?? []), t]);
  return [...groups].map(([group, items]) => ({ group, items }));
}

// ---------- Hiệu ứng (admin chọn cho từng thiệp) ----------

export const OPENINGS = [
  { id: "envelope", name: "Phong bì", description: "Chạm con dấu sáp: nắp lật, thư trượt lên" },
  { id: "curtain", name: "Rèm sân khấu", description: "Hai tấm rèm nhung kéo sang hai bên" },
  { id: "gate", name: "Cổng hai cánh", description: "Hai cánh cửa mở xoay 3D" },
  { id: "book", name: "Lật trang sách", description: "Bìa sách lật mở sang trái" },
  { id: "scroll", name: "Cuộn thư", description: "Cuộn giấy mở dọc rồi tan dần" },
  { id: "none", name: "Không có", description: "Vào thẳng nội dung thiệp" },
] as const;

export const PARTICLE_STYLES = [
  { id: "auto", name: "Theo mẫu" },
  { id: "petal", name: "Cánh hoa" },
  { id: "leaf", name: "Lá" },
  { id: "sparkle", name: "Kim tuyến" },
  { id: "heart", name: "Tim" },
  { id: "snow", name: "Tuyết" },
  { id: "bubble", name: "Bong bóng" },
  { id: "firefly", name: "Đom đóm" },
  { id: "confetti", name: "Giấy màu" },
  { id: "none", name: "Tắt" },
] as const;

export const HERO_STYLES = [
  { id: "kenburns", name: "Zoom chậm" },
  { id: "slideshow", name: "Trình chiếu" },
  { id: "parallax", name: "Thị sai khi cuộn" },
  { id: "still", name: "Tĩnh" },
] as const;

export const NAME_STYLES = [
  { id: "auto", name: "Theo mẫu" },
  { id: "write", name: "Viết tay" },
  { id: "typewriter", name: "Gõ phím" },
  { id: "letters", name: "Từng chữ cái" },
  { id: "fade", name: "Mờ dần" },
] as const;

export type OpeningStyle = (typeof OPENINGS)[number]["id"];
export type ParticleStyle = (typeof PARTICLE_STYLES)[number]["id"];
export type HeroStyle = (typeof HERO_STYLES)[number]["id"];
export type NameStyle = (typeof NAME_STYLES)[number]["id"];
export type InvitationEffects = { opening: OpeningStyle; particle: ParticleStyle; hero: HeroStyle; names: NameStyle };

export const DEFAULT_EFFECTS: InvitationEffects = { opening: "envelope", particle: "auto", hero: "kenburns", names: "auto" };

function pick<T extends readonly { id: string }[]>(list: T, value: unknown, fallback: T[number]["id"]): T[number]["id"] {
  return list.some((x) => x.id === value) ? (value as T[number]["id"]) : fallback;
}

/** Đọc hiệu ứng từ dữ liệu bất kỳ (JSON đã lưu hoặc form) – giá trị lạ trả về mặc định */
export function parseEffects(raw: unknown, fallback: InvitationEffects = DEFAULT_EFFECTS): InvitationEffects {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    opening: pick(OPENINGS, r.opening, fallback.opening),
    particle: pick(PARTICLE_STYLES, r.particle, fallback.particle),
    hero: pick(HERO_STYLES, r.hero, fallback.hero),
    names: pick(NAME_STYLES, r.names, fallback.names),
  };
}

export type InvitationEvent = {
  title: string;
  /** YYYY-MM-DD, giờ Việt Nam */
  date: string;
  /** HH:mm */
  time: string;
  /** Ngày âm lịch dạng chữ, ví dụ "Tức ngày 01 tháng 11 năm Bính Ngọ" */
  lunar: string;
  venue: string;
  address: string;
  /** Link Google Maps tuỳ chọn; trống thì tạo từ địa chỉ */
  mapUrl: string;
  /** Toạ độ chọn từ gợi ý địa chỉ (tuỳ chọn); mất khi sửa tay địa chỉ */
  lat?: number;
  lng?: number;
};

/** Nội dung admin chỉnh sửa (form) */
export type InvitationContent = {
  template: TemplateId;
  accent: string | null;
  groomName: string;
  brideName: string;
  groomFamily: string;
  brideFamily: string;
  message: string;
  events: InvitationEvent[];
  rsvpEnabled: boolean;
  wishesEnabled: boolean;
  effects: InvitationEffects;
};

/** Dữ liệu đầy đủ để hiển thị thiệp */
export type InvitationView = InvitationContent & {
  slug: string;
  photos: PhotoView[];
  cover: PhotoView | null;
  musicUrl: string | null;
};

export type WishView = { id: string; name: string; message: string; createdAt: string };

export const MAX_EVENTS = 3;
export const GUEST_PARAM = "khach";

export function emptyEvent(): InvitationEvent {
  return { title: "Lễ thành hôn", date: "", time: "11:00", lunar: "", venue: "", address: "", mapUrl: "" };
}

// ---------- Ngày giờ (luôn theo giờ Việt Nam, không phụ thuộc múi giờ máy) ----------

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const WEEKDAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

export function parseDate(date: string) {
  const m = DATE_RE.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = new Date(Date.UTC(y, mo - 1, d));
  if (utc.getUTCMonth() !== mo - 1) return null; // ngày không tồn tại (31/02…)
  return { y, m: mo, d, weekday: utc.getUTCDay() };
}

export function weekdayName(date: string) {
  const p = parseDate(date);
  return p ? WEEKDAYS[p.weekday] : "";
}

/** "20 . 12 . 2026" */
export function dotDate(date: string) {
  const p = parseDate(date);
  return p ? `${String(p.d).padStart(2, "0")} . ${String(p.m).padStart(2, "0")} . ${p.y}` : "";
}

/** Thời điểm sự kiện (ms) theo giờ Việt Nam */
export function eventTimestamp(e: Pick<InvitationEvent, "date" | "time">) {
  if (!parseDate(e.date)) return null;
  const time = TIME_RE.test(e.time) ? e.time : "00:00";
  return Date.parse(`${e.date}T${time}:00+07:00`);
}

/** Lưới lịch tháng (bắt đầu từ thứ hai); ô trống = null */
export function monthGrid(date: string) {
  const p = parseDate(date);
  if (!p) return null;
  const firstWeekday = new Date(Date.UTC(p.y, p.m - 1, 1)).getUTCDay();
  const offset = (firstWeekday + 6) % 7;
  const days = new Date(Date.UTC(p.y, p.m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return { year: p.y, month: p.m, day: p.d, cells };
}

type PlaceFields = Pick<InvitationEvent, "address" | "venue"> & Partial<Pick<InvitationEvent, "lat" | "lng">>;

export function validCoords(lat: unknown, lng: unknown) {
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    ? { lat, lng }
    : null;
}

/** "lat,lng" nếu sự kiện có toạ độ hợp lệ, không thì "nơi tổ chức, địa chỉ" */
export function mapsQuery(e: PlaceFields) {
  const c = validCoords(e.lat, e.lng);
  return c ? `${c.lat},${c.lng}` : [e.venue, e.address].filter(Boolean).join(", ");
}

export function mapsSearchUrl(e: PlaceFields & Pick<InvitationEvent, "mapUrl">) {
  if (/^https?:\/\//i.test(e.mapUrl)) return e.mapUrl;
  const query = mapsQuery(e);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function mapsEmbedUrl(e: PlaceFields) {
  const query = mapsQuery(e);
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
}

export function guestUrl(base: string, guest: string) {
  const name = guest.trim();
  return name ? `${base}?${GUEST_PARAM}=${encodeURIComponent(name)}` : base;
}

/** Tên khách từ query string: cắt gọn, giới hạn độ dài */
export function cleanGuestName(value: unknown) {
  const s = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return s.slice(0, 60);
}

// ---------- Kiểm tra dữ liệu admin gửi lên ----------

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseContent(raw: unknown): { ok: true; value: InvitationContent } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Dữ liệu không hợp lệ." };
  const r = raw as Record<string, unknown>;

  const groomName = str(r.groomName, 60);
  const brideName = str(r.brideName, 60);
  if (!groomName || !brideName) return { ok: false, error: "Cần nhập tên chú rể và cô dâu." };

  const accent = typeof r.accent === "string" && /^#[0-9a-f]{6}$/i.test(r.accent) ? r.accent.toLowerCase() : null;
  const rawEvents = Array.isArray(r.events) ? r.events.slice(0, MAX_EVENTS) : [];
  const events: InvitationEvent[] = rawEvents.map((e) => {
    const x = (e ?? {}) as Record<string, unknown>;
    const coords = validCoords(x.lat, x.lng);
    return {
      title: str(x.title, 60),
      date: parseDate(str(x.date, 10)) ? str(x.date, 10) : "",
      time: TIME_RE.test(str(x.time, 5)) ? str(x.time, 5) : "",
      lunar: str(x.lunar, 80),
      venue: str(x.venue, 120),
      address: str(x.address, 200),
      mapUrl: /^https?:\/\//i.test(str(x.mapUrl, 500)) ? str(x.mapUrl, 500) : "",
      ...(coords ? coords : {}),
    };
  });
  if (events.some((e) => !e.title || !e.date)) return { ok: false, error: "Mỗi sự kiện cần có tên và ngày." };

  return {
    ok: true,
    value: {
      // Mẫu ZenLove ("zl:<id>"): chỉ kiểm tra định dạng ở đây, server action kiểm tra mẫu có thật
      template: isZlTemplate(str(r.template, 80)) ? str(r.template, 80) : getTemplate(str(r.template, 20)).id,
      accent,
      groomName,
      brideName,
      groomFamily: str(r.groomFamily, 400),
      brideFamily: str(r.brideFamily, 400),
      message: str(r.message, 1000),
      events,
      rsvpEnabled: r.rsvpEnabled !== false,
      wishesEnabled: r.wishesEnabled !== false,
      effects: parseEffects(r.effects),
    },
  };
}

export function parseEventsJson(json: string): InvitationEvent[] {
  try {
    const parsed = parseContent({ groomName: "x", brideName: "x", events: JSON.parse(json) });
    return parsed.ok ? parsed.value.events : [];
  } catch {
    return [];
  }
}
