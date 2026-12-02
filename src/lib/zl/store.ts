import "server-only";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import Handlebars from "handlebars";
import type { ZlBinding } from "./bindings";
import { ZL_ID_RE } from "./overrides";

export type ZlTemplateSummary = {
  id: string;
  name: string;
  /** CANVAS (thiết kế tự do, toạ độ tuyệt đối) | FORM (bố cục theo khối) */
  engine: string;
  /** assets/... trong thư mục mẫu; null = không có ảnh đại diện */
  thumbnail: string | null;
  description: string;
};

export type ZlTemplateMeta = ZlTemplateSummary & {
  /** Slot chữ nằm trong thiệp, theo thứ tự xuất hiện, kèm chữ mẫu */
  slots: { id: string; sample: string; group?: string }[];
  /** Slot "Quý Khách" – thay bằng tên khách khi link có ?khach= */
  guestSlots: string[];
  /** Slot có chữ "Quý Khách" trong câu – link có tên khách thì thay đúng chữ đó */
  guestInline?: string[];
  /** Slot → mẫu chữ lấy từ dữ liệu thiệp (tên, ngày giờ, âm lịch, địa chỉ, cha mẹ) – lib/zl/bindings.ts */
  bindings?: Record<string, ZlBinding>;
  /** Ảnh cưới mẫu theo thứ tự xuất hiện → ảnh trong album của thiệp */
  photos?: string[];
  /** Slot do runtime ghi (ô lịch tháng, ô đếm ngược) – không liên kết, không sửa tay */
  dynamicSlots?: string[];
  /** Tên sự kiện theo tiêu đề khối, số sự kiện, mẫu có mục nhà trai/nhà gái – form Nội dung theo đúng mẫu */
  eventTitles?: (string | null)[];
  eventCount?: number;
  usesFamily?: boolean;
  /** Bản đồ (data-zl-map theo thứ tự) → ô địa chỉ hiện cạnh bản đồ */
  maps?: { slot: string | null }[];
};

export type ZlTemplate = {
  meta: ZlTemplateMeta;
  config: Record<string, unknown>;
  card: HandlebarsTemplateDelegate;
};

/** Thư mục mẫu đã nhập (scripts/zl-import.mjs). Mặc định STORAGE_DIR/zl-templates */
export const zlRoot = () =>
  path.resolve(process.cwd(), process.env.ZL_TEMPLATES_DIR || path.join(process.env.STORAGE_DIR || "storage", "zl-templates"));

const readJson = async <T>(file: string): Promise<T> => JSON.parse(await readFile(file, "utf8")) as T;
const mtime = (file: string) => stat(file).then((s) => s.mtimeMs, () => -1);

let indexCache: { mtime: number; list: ZlTemplateSummary[] } | null = null;

/** Danh sách mẫu (rỗng nếu chưa nhập) – đọc lại khi index.json đổi */
export async function listZlTemplates(): Promise<ZlTemplateSummary[]> {
  const file = path.join(zlRoot(), "index.json");
  const m = await mtime(file);
  if (m < 0) return [];
  if (indexCache?.mtime !== m) indexCache = { mtime: m, list: await readJson<ZlTemplateSummary[]>(file) };
  return indexCache.list;
}

export async function hasZlTemplate(id: string) {
  return ZL_ID_RE.test(id) && (await mtime(path.join(zlRoot(), id, "card.hbs"))) >= 0;
}

// Biên dịch Handlebars tốn thời gian (layout vài trăm KB) → giữ trong bộ nhớ, biên dịch lại khi chạy import lần nữa
const templateCache = new Map<string, { mtime: number; template: ZlTemplate }>();

/** assets/... của mẫu → URL; ảnh thiệp đã upload (/api/photos/...) giữ nguyên; còn lại → rỗng */
export function zlAssetUrl(id: string, reference: unknown) {
  if (typeof reference !== "string") return "";
  if (/^\/api\/photos\/[\w-]+\/\d+$/.test(reference) || /^\/api\/music\/[\w.-]+$/.test(reference)) return reference;
  const normalized = reference.replaceAll("\\", "/").replace(/^\.?\//, "");
  if (!normalized.startsWith("assets/") || /[?#\0]/.test(normalized) || normalized.split("/").some((s) => !s || s === "." || s === "..")) {
    return "";
  }
  return `/zl/${id}/${normalized.split("/").map(encodeURIComponent).join("/")}`;
}

function createEngine(id: string) {
  const engine = Handlebars.create();
  // Các helper layout do crawler sinh ra dùng (xem template/lib/server/template-renderer.js)
  engine.registerHelper("asset", (reference: unknown) => zlAssetUrl(id, reference));
  engine.registerHelper("json", (value: unknown) =>
    new engine.SafeString(JSON.stringify(value ?? null).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026")),
  );
  engine.registerHelper("eq", (a: unknown, b: unknown) => a === b);
  engine.registerHelper("and", (...args: unknown[]) => args.slice(0, -1).every(Boolean));
  engine.registerHelper("or", (...args: unknown[]) => args.slice(0, -1).some(Boolean));
  engine.registerHelper("sectionEnabled", function (this: { sections?: { id?: string; type?: string; enabled?: boolean }[] }, id: string) {
    const section = this.sections?.find((s) => s.id === id || s.type === id);
    return section ? section.enabled !== false : true;
  });
  return engine;
}

export async function loadZlTemplate(id: string): Promise<ZlTemplate | null> {
  if (!ZL_ID_RE.test(id)) return null;
  const dir = path.join(zlRoot(), id);
  const cardFile = path.join(dir, "card.hbs");
  const m = await mtime(cardFile);
  if (m < 0) return null;
  const cached = templateCache.get(id);
  if (cached?.mtime === m) return cached.template;

  const [source, meta, config] = await Promise.all([
    readFile(cardFile, "utf8"),
    readJson<ZlTemplateMeta>(path.join(dir, "meta.json")),
    readJson<Record<string, unknown>>(path.join(dir, "config.json")),
  ]);
  const template = { meta, config, card: createEngine(id).compile(source, { strict: false }) };
  templateCache.set(id, { mtime: m, template });
  return template;
}

const SEGMENT_RE = /^[\w.-]{1,200}$/;

/** File asset của mẫu: CSS riêng của mẫu trước, rồi kho chung _pool (ảnh/font/nhạc không trùng lặp). null = không hợp lệ */
export async function zlAssetFile(id: string, segments: string[]) {
  if (!ZL_ID_RE.test(id) || !segments.length || segments.some((s) => !SEGMENT_RE.test(s) || s.startsWith("."))) return null;
  // assets/js chỉ là bản lưu trữ JS gốc – không phục vụ
  if (segments[0] === "js") return null;
  const root = zlRoot();
  for (const base of [path.join(root, id, "assets"), path.join(root, "_pool")]) {
    const file = path.join(base, ...segments);
    if (!file.startsWith(base + path.sep)) continue;
    const s = await stat(file).catch(() => null);
    if (s?.isFile()) return { file, size: s.size };
  }
  return null;
}
