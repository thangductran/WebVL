// Nhập mẫu thiệp ZenLove (thư mục do crawler ở template/ tạo ra) vào STORAGE_DIR/zl-templates để website dùng.
// Mỗi mẫu: bỏ khung trang ZenLove (thanh bên, nút "Dùng mẫu này", meta/OG của ZenLove), chỉ giữ phần thiệp → card.hbs;
// ảnh/font/nhạc gom vào _pool/ theo tên file (tên có hash, đã kiểm cùng nội dung) để không lưu trùng; CSS giữ riêng từng mẫu.
// Không chép raw/ (bằng chứng crawl) và assets/js/ (JS gốc chỉ lưu trữ, không chạy).
//
//   node --env-file=.env scripts/zl-import.mjs [--src template/templates] [--out <STORAGE_DIR>/zl-templates] [--only a,b]
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Handlebars from "handlebars";
import { parse, serialize } from "parse5";
import sharp from "sharp";
import { inferBindings } from "./zl-bindings.mjs";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const SRC = path.resolve(arg("src", "template/templates"));
const OUT = path.resolve(arg("out", path.join(process.env.STORAGE_DIR || "storage", "zl-templates")));
const ONLY = arg("only", "").split(",").filter(Boolean);
// Hiệu chỉnh tay theo từng mẫu cho phần nhận diện tự động (sau khi soát từng mẫu):
// { "<mẫu>": { "text-0012": { "t": "{groom}" } | null (bỏ liên kết), "$photosAdd": [...], "$photosRemove": [...] } }
const OVERRIDES_FILE = fileURLToPath(new URL("./zl-bindings.overrides.json", import.meta.url));

const ID_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
const SLOT_RE = /x-source-slots '(text-\d+)'/g;
const MEDIA_RE = /x-source-media '((?:bg-)?media-\d+)'/g;
// Chữ chào khách mặc định – khi link có ?khach=… thì thay bằng tên khách
const GUEST_RE = /^(quý\s*khách|bạn\s*(và|&)\s*(gia\s*đình|người\s*thương|ny)|tên\s*khách\s*mời)$/i;
// Câu có chữ "Quý Khách" ("TRÂN TRỌNG KÍNH MỜI QUÝ KHÁCH đến") – link có ?khach=… thì thay đúng chữ đó bằng tên khách
const GUEST_INLINE_RE = /quý\s*khách|bạn\s*(và|&)\s*gia\s*đình/i;

const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const classes = (node) => (attr(node, "class") || "").split(/\s+/).filter(Boolean);
const children = (node) => node.childNodes ?? [];

function* walk(node) {
  yield node;
  for (const child of children(node)) yield* walk(child);
  if (node.content) yield* walk(node.content);
}

function find(root, test) {
  for (const node of walk(root)) if (node.tagName && test(node)) return node;
  return null;
}

function setAttr(node, name, value) {
  const existing = node.attrs.find((a) => a.name === name);
  if (existing) existing.value = value;
  else node.attrs.push({ name, value });
}

function removeNode(node) {
  const list = node.parentNode?.childNodes;
  if (list) list.splice(list.indexOf(node), 1);
}

/** Thẻ head được giữ: charset, viewport, CSS, font preload, style, title. Còn lại (meta/OG/icon/manifest của ZenLove) bỏ. */
function keepHeadNode(node) {
  if (!node.tagName) return node.nodeName === "#text";
  if (node.tagName === "meta") return attr(node, "charset") !== undefined || attr(node, "name") === "viewport";
  if (node.tagName === "link") {
    const rel = attr(node, "rel");
    return rel === "stylesheet" || (rel === "preload" && attr(node, "as") === "font");
  }
  return node.tagName === "style" || node.tagName === "title";
}

/** Slot chữ / ảnh xuất hiện trong một nút (theo thứ tự tài liệu, không trùng) */
function collectRefs(root, re) {
  const found = new Set();
  for (const node of walk(root)) {
    const text = node.nodeName === "#text" ? node.value : (node.attrs ?? []).map((a) => a.value).join(" ");
    for (const m of text.matchAll(re)) found.add(m[1]);
  }
  return [...found];
}

const readJson = async (file, fallback) => {
  try {
    return JSON.parse((await readFile(file, "utf8")).replace(/^﻿/, ""));
  } catch (error) {
    if (fallback !== undefined) return fallback;
    throw error;
  }
};

const sha256 = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");

/** File hiệu chỉnh: không có file = không hiệu chỉnh; file hỏng → dừng (không âm thầm bỏ qua hiệu chỉnh đã soát) */
async function readOverrides() {
  try {
    return JSON.parse((await readFile(OVERRIDES_FILE, "utf8")).replace(/^﻿/, ""));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw new Error(`${path.basename(OVERRIDES_FILE)}: ${error.message}`);
  }
}

/** Mỗi mục: slot → { t, e?: 0|1|2, u?, k? } hoặc null; "$photosAdd"/"$photosRemove" → mảng media có trong thiệp */
function validateFix(fix, cardSlots, photoMedia) {
  if (typeof fix !== "object" || fix === null || Array.isArray(fix)) throw new Error("hiệu chỉnh phải là object");
  for (const [key, value] of Object.entries(fix)) {
    if (key === "$photosAdd" || key === "$photosRemove") {
      if (!Array.isArray(value) || value.some((m) => !photoMedia.includes(m))) throw new Error(`hiệu chỉnh ${key}: cần mảng media có trong thiệp`);
      continue;
    }
    if (!cardSlots.includes(key)) throw new Error(`hiệu chỉnh cho ${key} – slot không có trong thiệp`);
    if (value === null) continue;
    const valid =
      typeof value === "object" &&
      typeof value.t === "string" &&
      (value.e === undefined || [0, 1, 2].includes(value.e)) &&
      (value.u === undefined || typeof value.u === "boolean") &&
      (value.k === undefined || typeof value.k === "string");
    if (!valid) throw new Error(`hiệu chỉnh cho ${key}: cần { t: string, e?: 0|1|2, u?: boolean, k?: string } hoặc null`);
  }
}

async function listFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full)));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const poolHashes = new Map();

/** Chép asset: CSS và file trùng tên khác nội dung → riêng mẫu; còn lại → _pool. Trả số byte mới ghi. */
async function copyAssets(srcAssets, outTemplate) {
  let written = 0;
  for (const file of await listFiles(srcAssets)) {
    const rel = path.relative(srcAssets, file).split(path.sep).join("/");
    const kind = rel.split("/")[0];
    if (kind === "js") continue;
    const hash = await sha256(file);
    let target = path.join(OUT, "_pool", rel);
    if (kind === "css") target = path.join(outTemplate, "assets", rel);
    else {
      const known = poolHashes.get(rel) ?? (await stat(target).then(() => sha256(target), () => null));
      if (known && known !== hash) target = path.join(outTemplate, "assets", rel);
      else if (known) {
        poolHashes.set(rel, known);
        continue;
      }
      if (target.startsWith(path.join(OUT, "_pool"))) poolHashes.set(rel, hash);
    }
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(file, target);
    written += (await stat(file)).size;
  }
  return written;
}

/** Thay thư mục mẫu bằng bản mới. Windows hay khoá file tạm thời (EPERM/EBUSY khi server/antivirus đang đọc) → thử lại */
async function swapDir(tmpDir, outDir) {
  for (let attempt = 1; ; attempt++) {
    try {
      await rm(outDir, { recursive: true, force: true });
      await rename(tmpDir, outDir);
      return;
    } catch (error) {
      if (attempt >= 8 || !["EPERM", "EBUSY", "EACCES", "ENOTEMPTY"].includes(error.code)) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 250));
    }
  }
}

const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const element = (tagName, attrs, childNodes = []) => ({
  nodeName: tagName,
  tagName,
  attrs: Object.entries(attrs).map(([name, value]) => ({ name, value })),
  namespaceURI: "http://www.w3.org/1999/xhtml",
  childNodes,
  parentNode: null,
});
const textNode = (value) => ({ nodeName: "#text", value, parentNode: null });

function append(parent, child) {
  child.parentNode = parent;
  parent.childNodes.push(child);
}

function replaceNode(oldNode, newNode) {
  const list = oldNode.parentNode.childNodes;
  newNode.parentNode = oldNode.parentNode;
  list[list.indexOf(oldNode)] = newNode;
}

/** Chữ hiển thị của một nút, slot thay bằng chữ mẫu */
function visibleText(node, slots) {
  let text = "";
  for (const n of walk(node)) {
    if (n.nodeName === "#text") text += n.value.replace(/\{\{lookup extensions\.x-source-slots '([^']+)'\}\}/g, (_, id) => slots[id] ?? "");
  }
  return text.replace(/\s+/g, " ").trim();
}

const hasAncestor = (node, test) => {
  for (let p = node.parentNode; p; p = p.parentNode) if (p.tagName && test(p)) return true;
  return false;
};

// Nút vốn chạy bằng JS ZenLove (không còn) → public/zl/runtime.js mở hộp RSVP/lời chúc, bản đồ, quà mừng, lịch
const ACTIONS = [
  [/^xác nhận tham dự$/i, "rsvp"],
  [/^(viết|gửi) lời chúc$/i, "wish"],
  [/^nhấn để ký tên$/i, "wish"],
  [/^xem tất cả lời chúc$/i, "wishes"],
  [/^google maps?$/i, "map-google"],
  [/^(xem )?chỉ đường$|^mở trong google maps?$|^xem bản đồ$/i, "map-google"],
  [/^apple maps?$/i, "map-apple"],
  [/^thêm vào lịch$/i, "calendar"],
  [/^gửi quà mừng cưới$|^gửi quà mừng$/i, "gift"],
];

// Chữ ghi công của nền tảng gốc (crawler đổi tên thành "NgocXinh Studio") – thiệp của khách không hiện
const CREDIT_RE =
  /^(built with )?(ngocxinh studio(\.me)?|ngocxinh studio - thiệp cưới online miễn phí|(thiệp online|thiết kế thiệp( cưới)?( online)?) tại ngocxinh studio(\.me)?)$/i;

/** Bỏ dải "Built with …", chân trang bản quyền, link về zenlove.me và ô chữ chỉ chứa lời ghi công */
function removeCredits(card, slots) {
  let removed = 0;
  for (const node of [...walk(card)]) {
    if (!node.tagName || !node.parentNode) continue;
    const c = classes(node);
    const own = c.includes("watermark") || c.includes("mc-built-with") || c.includes("mc-copyright") || /zenlove\.me/i.test(attr(node, "href") ?? "");
    const textBox =
      !own &&
      attr(node, "data-node-id") !== undefined &&
      !hasAncestor(node, (p) => attr(p, "data-node-id") !== undefined) &&
      CREDIT_RE.test(visibleText(node, slots));
    if (!own && !textBox) continue;
    removeNode(node);
    node.parentNode = null;
    removed += 1;
  }
  return removed;
}

const isClickable = (node) =>
  node.tagName === "button" || attr(node, "role") === "button" || /cursor:\s*pointer/.test(attr(node, "style") ?? "");

function markActions(card, slots) {
  let marked = 0;
  for (const node of walk(card)) {
    if (!node.tagName || hasAncestor(node, (p) => p.tagName === "form")) continue;
    const c = classes(node);
    // Nút nhạc của mẫu FORM → runtime điều khiển (không thêm nút nhạc thứ hai)
    if (node.tagName === "button" && c.includes("sound")) {
      setAttr(node, "data-wedding-music-toggle", "");
      continue;
    }
    // Nút trên khung bản đồ (mở bản đồ lớn)
    if (node.tagName === "button" && hasAncestor(node, (p) => classes(p).includes("map-box"))) {
      setAttr(node, "data-zl-open", "map-google");
      marked += 1;
      continue;
    }
    if (!isClickable(node) || (node.tagName !== "button" && hasAncestor(node, (p) => attr(p, "data-zl-open") !== undefined))) continue;
    const text = visibleText(node, slots);
    // Nội dung tải từ máy chủ ZenLove (phỏng vấn, câu chuyện chưa có trong mẫu) → không có gì để mở, ẩn nút
    if (/^đọc phỏng vấn/i.test(text) || (c.includes("toggle-button") && children(node.parentNode).filter((x) => x.tagName).length <= 2)) {
      setAttr(node, "data-zl-hide", "");
      continue;
    }
    if (node.tagName !== "button" && !ACTIONS.some(([re]) => re.test(text))) continue;
    // Nút mở màn che đầu thiệp (cửa, ảnh bìa) → runtime mở/ẩn màn che
    if (/^(mở|xem) thiệp$/i.test(text) && attr(node, "data-wedding-open") === undefined) {
      setAttr(node, "data-wedding-open", "");
      marked += 1;
      continue;
    }
    let action = ACTIONS.find(([re]) => re.test(text))?.[1];
    if (!action && /^xem tất cả$/i.test(text) && hasAncestor(node, (p) => /guestbook/.test(attr(p, "id") ?? ""))) action = "wishes";
    if (action) {
      setAttr(node, "data-zl-open", action);
      // Crawler có lúc gắn data-wedding-open (nút mở màn che) cho cả nút "Xem tất cả lời chúc" – không phải màn che
      node.attrs = node.attrs.filter((a) => a.name !== "data-wedding-open");
      marked += 1;
    }
  }
  return marked;
}

/**
 * Thứ tự đọc của slot chữ: mẫu FORM theo DOM; mẫu CANVAS (định vị tuyệt đối, DOM theo thứ tự thêm phần tử) theo hàng từ trên
 * xuống, trái sang phải – khối hai cột (mọi phần tử nằm gọn nửa trái hoặc nửa phải, ≥ 2 hàng: nhà trai | nhà gái) đọc hết cột
 * trái rồi cột phải. Dùng cho suy ra liên kết (chữ đứng cạnh nhau) và danh sách chữ trong trang quản trị.
 */
function readingOrder(card, engine, ids, cardWidth = 488) {
  if (engine !== "CANVAS") return ids;
  const items = new Map();
  let dom = 0;
  const visit = (node, box) => {
    let b = box;
    const style = attr(node, "style") ?? "";
    if (/position:\s*absolute/.test(style)) {
      const px = (name) => Number(new RegExp(`(?:^|;)\\s*${name}:\\s*(-?[\\d.]+)px`).exec(style)?.[1] ?? Number.NaN);
      const width = px("width");
      b = { top: box.top + (px("top") || 0), left: box.left + (px("left") || 0), width: Number.isFinite(width) ? width : null };
    }
    if (node.nodeName === "#text") for (const m of node.value.matchAll(SLOT_RE)) if (!items.has(m[1])) items.set(m[1], { id: m[1], ...b, dom: dom++ });
    for (const child of children(node)) visit(child, b);
    if (node.content) visit(node.content, b);
  };
  visit(card, { top: 0, left: 0, width: null });

  const mid = cardWidth / 2;
  const list = [...items.values()];
  for (const o of list) o.half = o.width === null ? null : o.left + o.width <= mid + 8 ? "L" : o.left >= mid - 8 ? "R" : null;
  // Hàng: các phần tử có top lệch ≤ 12px so với phần tử đầu hàng
  const rows = [];
  for (const o of list.sort((a, b) => a.top - b.top || a.dom - b.dom)) {
    const row = rows.at(-1);
    if (row && o.top - row[0].top <= 12) row.push(o);
    else rows.push([o]);
  }
  for (const row of rows) row.sort((a, b) => a.left - b.left || a.dom - b.dom);
  const order = [];
  let band = [];
  const flush = () => {
    const flat = band.flat();
    if (band.length >= 2 && new Set(flat.map((o) => o.half)).size === 2) order.push(...flat.filter((o) => o.half === "L"), ...flat.filter((o) => o.half === "R"));
    else order.push(...flat);
    band = [];
  };
  for (const row of rows) {
    if (row.every((o) => o.half)) band.push(row);
    else {
      flush();
      order.push(...row);
    }
  }
  flush();
  // Slot chỉ nằm trong thuộc tính (alt/title ảnh) không có vị trí → giữ thứ tự DOM, xếp cuối
  return [...order.map((o) => o.id), ...ids.filter((id) => !items.has(id))];
}

/**
 * Bản đồ trong mẫu: iframe Google Maps bị crawler tắt (src about:blank, truy vấn mẫu "zenlove…") hoặc ảnh chụp bản đồ tĩnh.
 * Gắn data-zl-map="<số thứ tự>" – runtime thay bằng bản đồ nhúng theo địa chỉ của thiệp. Trả về danh sách bản đồ kèm ô địa chỉ
 * gần nhất (mẫu FORM: ô địa chỉ đứng trước trong tài liệu; CANVAS: ô địa chỉ gần nhất theo chiều dọc).
 */
function markMaps(card, engine, bindings) {
  const maps = [];
  const isMap = (n) =>
    classes(n).includes("map-box") ||
    classes(n).includes("google-map") ||
    (n.tagName === "iframe" && /maps\.google|google\.[a-z.]+\/maps/i.test(attr(n, "data-external-src") ?? ""));
  const isAddress = (id) => /\{(address|groomAddress|brideAddress|groomPlace|bridePlace)\}/.test(bindings[id]?.t ?? "");
  // Vị trí đọc: CANVAS = top tuyệt đối, FORM = thứ tự trong tài liệu
  const items = [];
  let dom = 0;
  const visit = (node, top) => {
    let t = top;
    const style = attr(node, "style") ?? "";
    if (engine === "CANVAS" && /position:\s*absolute/.test(style)) t += Number(/(?:^|;)\s*top:\s*(-?[\d.]+)px/.exec(style)?.[1] ?? 0);
    const key = engine === "CANVAS" ? t : dom++;
    if (node.tagName && isMap(node) && !hasAncestor(node, (p) => attr(p, "data-zl-map") !== undefined)) {
      setAttr(node, "data-zl-map", String(maps.length));
      items.push({ map: maps.length, key });
      maps.push({ slot: null });
    }
    if (node.nodeName === "#text") for (const m of node.value.matchAll(SLOT_RE)) if (isAddress(m[1])) items.push({ slot: m[1], key });
    for (const child of children(node)) visit(child, t);
    if (node.content) visit(node.content, t);
  };
  visit(card, 0);
  const slotsAt = items.filter((i) => i.slot);
  for (const m of items.filter((i) => i.map !== undefined)) {
    const before = slotsAt.filter((s) => s.key <= m.key + (engine === "CANVAS" ? 20 : 0));
    const pick =
      engine === "CANVAS"
        ? [...slotsAt].sort((a, b) => Math.abs(a.key - m.key) - Math.abs(b.key - m.key))[0]
        : (before.at(-1) ?? slotsAt.find((s) => s.key > m.key));
    maps[m.map].slot = pick?.slot ?? null;
  }
  return maps;
}

// Nhóm chữ trong trang sửa thiệp: theo khu vực của mẫu (FORM có id="section-…" / data-section-id), không có thì theo loại liên kết
const SECTION_GROUPS = [
  [/(account|gift|bank)/, "gift"],
  [/(rsvp|attend)/, "rsvp"],
  [/(guestbook|wish)/, "wishes"],
  [/(gallery|album|photo)/, "gallery"],
  [/(story|love|interview)/, "story"],
  [/(ending|thank|footer)/, "ending"],
  [/(ceremony|location|map|calendar|dday|countdown|timeline|event|schedule)/, "event"],
  [/(family|parent|invitation)/, "family"],
  [/(main|intro|cover|opening|envelope|hero)/, "cover"],
];
const UI_TAGS = new Set(["button", "select", "option", "label", "form", "a"]);

/** slot → nhóm: cover | family | event | story | gallery | gift | rsvp | wishes | ending | content | ui (chữ trên nút/biểu mẫu) */
function slotGroups(card, bindings) {
  const seen = {};
  const visit = (node, section, ui) => {
    let sec = section;
    let isUi = ui;
    if (node.tagName) {
      const id = attr(node, "id");
      const key = id?.startsWith("section-") ? id : attr(node, "data-section-id");
      if (key) sec = key.replace(/-\d+$/, "");
      if (UI_TAGS.has(node.tagName) || attr(node, "data-zl-open") !== undefined) isUi = true;
      // Chữ trong thuộc tính (alt, title, placeholder) – không hiện như chữ thường
      for (const a of node.attrs ?? []) if (a.name !== "class") for (const m of a.value.matchAll(SLOT_RE)) seen[m[1]] ??= { section: sec, ui: true };
    }
    if (node.nodeName === "#text") for (const m of node.value.matchAll(SLOT_RE)) seen[m[1]] ??= { section: sec, ui: isUi };
    for (const child of children(node)) visit(child, sec, isUi);
    if (node.content) visit(node.content, sec, isUi);
  };
  visit(card, null, false);
  const groups = {};
  for (const [id, { section, ui }] of Object.entries(seen)) {
    const k = bindings[id]?.k;
    if (k === "family") groups[id] = "family";
    else if (ui && !k) groups[id] = "ui";
    else if (section) groups[id] = SECTION_GROUPS.find(([re]) => re.test(section))?.[1] ?? (k ? "event" : "content");
    else groups[id] = k === "name" ? "cover" : k ? "event" : "content";
  }
  return groups;
}

/** Slot của các text node trong một nút */
const slotsIn = (node) => {
  const out = [];
  for (const n of walk(node)) {
    const m = n.nodeName === "#text" && /x-source-slots '([^']+)'/.exec(n.value);
    if (m) out.push(m[1]);
  }
  return out;
};

/** HTML của một ô lịch bỏ phần riêng từng ô (slot, ghi chú) – ô giống nhau có cùng "chữ ký" */
const cellSignature = (cell) =>
  serialize({ nodeName: "#document-fragment", childNodes: [cell] })
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\{\{[^}]*\}\}/g, "#")
    .replace(/text-\d+/g, "T");

/**
 * Lịch tháng trong mẫu: một khối có ≥ 28 ô con, ô số đánh 1, 2, 3… liên tiếp, phía trước là ô trống (lệch theo thứ).
 * Đánh dấu để public/zl/runtime.js dựng lại theo tháng cưới: khối data-zl-calendar, ô ngày data-zl-day (+ phần tử chứa số
 * data-zl-day-num, số âm data-zl-lunar-num), ô trống data-zl-empty, ô ngày cưới data-zl-day-special.
 * Ô ngày cưới = ô khác hẳn các ô còn lại (1–2 ô có tim/class riêng); nhóm ô cùng cột thứ (Chủ nhật tô màu) là kiểu cột, không phải ngày cưới.
 * Trả về slot trong ô ngày/ô trống (runtime ghi đè, không liên kết dữ liệu).
 */
function markCalendars(card, slots) {
  const inside = new Set();
  let calendars = 0;
  // Ô lịch có 1 số (ngày dương) hoặc 2 số (dương + âm, vd. "1 · 23")
  const numberOf = (cell) => {
    const ids = slotsIn(cell);
    const nums = ids.map((id) => String(slots[id] ?? "").trim()).filter((s) => /^\d{1,2}(\/\d{1,2})?$/.test(s));
    return nums.length === 1 || nums.length === 2 ? Number.parseInt(nums[0], 10) : null;
  };
  const isNumberText = (n) => {
    const m = n.nodeName === "#text" && /x-source-slots '([^']+)'/.exec(n.value);
    return Boolean(m) && /^\d{1,2}(\/\d{1,2})?$/.test(String(slots[m[1]] ?? "").trim());
  };
  // Phần tử chứa số còn chứa thứ khác (span ngày âm, số còn lại) → bọc riêng số trong <span> để runtime ghi số không xoá phần kia
  const crowded = (p) => children(p).filter((c) => c.tagName || (c.nodeName === "#text" && c.value.trim())).length > 1;
  const markNumber = (textNode, name) => {
    if (!crowded(textNode.parentNode)) return setAttr(textNode.parentNode, name, "");
    const span = element("span", { [name]: "" });
    replaceNode(textNode, span);
    append(span, textNode);
  };
  for (const grid of [...walk(card)]) {
    if (!grid.tagName || attr(grid, "data-zl-calendar") !== undefined) continue;
    const cells = children(grid).filter((c) => c.tagName);
    if (cells.length < 28 || cells.length > 60) continue;
    const numbers = cells.map(numberOf);
    const first = numbers.indexOf(1);
    if (first < 0) continue;
    let last = first;
    while (numbers[last + 1] === numbers[last] + 1) last += 1;
    if (numbers[last] < 28) continue;

    calendars += 1;
    setAttr(grid, "data-zl-calendar", "0");
    const days = cells.slice(first, last + 1);
    const groups = new Map();
    days.forEach((cell, i) => {
      const sig = cellSignature(cell);
      if (!groups.has(sig)) groups.set(sig, []);
      groups.get(sig).push(i + 1);
    });
    const normal = [...groups.values()].sort((a, b) => b.length - a.length)[0];
    let special = new Set();
    for (const list of groups.values()) {
      if (list !== normal && list.length <= 2 && new Set(list.map((d) => d % 7)).size === list.length) list.forEach((d) => special.add(d));
    }
    // Ô nào cũng khác nhau (style riêng từng ô) → chỉ tin ô có ảnh/biểu tượng
    if (special.size > 3) {
      special = new Set([...special].filter((d) => [...walk(days[d - 1])].some((n) => n.tagName === "img" || n.tagName === "svg")));
      if (special.size > 3) special = new Set();
    }
    days.forEach((cell, i) => {
      setAttr(cell, "data-zl-day", String(i + 1));
      if (special.has(i + 1)) setAttr(cell, "data-zl-day-special", "");
      // Số đầu = ngày dương, số thứ hai (nếu có) = ngày âm
      const texts = [...walk(cell)].filter(isNumberText).slice(0, 2);
      texts.forEach((n, k) => markNumber(n, k === 0 ? "data-zl-day-num" : "data-zl-lunar-num"));
    });
    // Ô trống trước ngày 1 và sau ngày cuối (không có số)
    cells.forEach((cell, i) => {
      if ((i < first || i > last) && numbers[i] === null && !slotsIn(cell).some((id) => String(slots[id] ?? "").trim())) setAttr(cell, "data-zl-empty", "");
    });
    for (const cell of cells) {
      if (attr(cell, "data-zl-day") === undefined && attr(cell, "data-zl-empty") === undefined) continue;
      for (const id of collectRefs(cell, SLOT_RE)) inside.add(id);
    }
    // Năm in chìm trong khối lịch ("2028" mờ phía sau các ô) → runtime ghi năm của tháng cưới
    for (const n of [...walk(grid)]) {
      const m = n.nodeName === "#text" && /x-source-slots '([^']+)'/.exec(n.value);
      if (!m || inside.has(m[1]) || !/^\d{4}$/.test(String(slots[m[1]] ?? "").trim())) continue;
      markNumber(n, "data-zl-year");
      inside.add(m[1]);
    }
  }
  return { calendars, inside };
}

// Ảnh trang trí có tên đọc được (sau khi giải base64): "envelope-background_…", "flower2-decoration_…", "bg-effect-fall-1"…
const DECOR_NAME_RE =
  /(background|decor|flower|floral|frame|envelope|castle|texture|pattern|border|ornament|icon|logo|\bbg\b|bg[-_]|banner|effect|line[-_]?art|sticker|shape|overlay|title|seal|wax|ribbon|leaf|leaves|paper|stamp|mask|phoenix|dragon|chu[-_]hy|heart|star|arrow|map|long_|save[-_]the|calendar|music|deco)/i;

function decodedName(src) {
  // Bỏ tiền tố hash (của import và của ZenLove, vd. "13e9ce1fa6-") trước phần tên base64
  const base = String(src).split("/").pop().replace(/\.[a-z0-9]+$/i, "").replace(/^([0-9a-f]{8,16}-)+/, "");
  let name = base;
  try {
    const once = Buffer.from(base.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    if (/^[\x20-\x7e]{4,}$/.test(once)) name = once;
  } catch {}
  return name;
}

/**
 * Ảnh cưới mẫu (ảnh cặp đôi ZenLove dùng làm mẫu) – theo thứ tự xuất hiện trong thiệp:
 * ảnh từ thư viện /uploads/ của ZenLove, hoặc ảnh riêng của mẫu (/templates/<id>/images/) có tên không phải đồ trang trí;
 * loại ảnh có nền trong suốt hoặc nhỏ (< 200px) – đó là hoa lá, khung, biểu tượng.
 */
async function classifyPhotos(config, mediaIds, dir) {
  const media = config.extensions?.["x-source-media"] ?? {};
  const photos = [];
  for (const id of mediaIds) {
    const entry = media[id];
    const url = String(entry?.originalUrl ?? "");
    if (!entry?.src || !/\.(jpe?g|webp|png|avif)$/i.test(entry.src)) continue;
    const fromUploads = /\/uploads\//.test(url);
    const fromTemplate = /\/templates\/[0-9a-f-]{36}\/(images|assets)\//.test(url);
    if (!fromUploads && !(fromTemplate && !DECOR_NAME_RE.test(decodedName(entry.src)))) continue;
    try {
      const meta = await sharp(path.join(dir, entry.src)).metadata();
      // Ảnh nhỏ là biểu tượng; ảnh thư viện thu nhỏ 300×169 vẫn là ảnh cưới
      const [w, h] = [meta.width ?? 0, meta.height ?? 0];
      if (Math.min(w, h) < 150 || Math.max(w, h) < 250) continue;
      if (meta.hasAlpha) {
        const { channels } = await sharp(path.join(dir, entry.src)).stats();
        if (channels[3] && channels[3].min < 250) continue; // có điểm trong suốt → đồ trang trí cắt nền
      }
    } catch {
      continue;
    }
    photos.push(id);
  }
  return photos;
}

const COUNTDOWN_UNITS = [
  ["days", /^(ngày|days?)$/i],
  ["hours", /^(giờ|hours?)$/i],
  ["minutes", /^(phút|min(ute)?s?)$/i],
  ["seconds", /^(giây|sec(ond)?s?)$/i],
];

/**
 * Đồng hồ đếm ngược trong mẫu là các ô số + nhãn ("69 | ngày", "Ngày | 69", hoặc mỗi chữ số một ô) không có đánh dấu.
 * Gắn data-countdown-unit vào ô số theo nhãn đứng cạnh; chỉ giữ data-wedding-countdown ở khối ngoài cùng
 * (khối lồng bên trong bị runtime ghi đè cả khối).
 */
function markCountdowns(card, slots) {
  const isBlock = (n) => n.tagName && attr(n, "data-wedding-countdown") !== undefined;
  const blocks = [...walk(card)].filter(isBlock);
  const outer = blocks.filter((n) => !hasAncestor(n, isBlock));
  for (const n of blocks) if (!outer.includes(n)) n.attrs = n.attrs.filter((a) => a.name !== "data-wedding-countdown");

  let marked = 0;
  const assign = (block, elements, unit) => {
    for (const el of elements) {
      if (el === block || !el.tagName) continue;
      setAttr(el, "data-countdown-unit", unit);
      marked += 1;
    }
  };
  for (const block of outer) {
    const tokens = [];
    for (const t of walk(block)) {
      const slot = t.nodeName === "#text" && /x-source-slots '([^']+)'/.exec(t.value)?.[1];
      if (!slot) continue;
      const text = String(slots[slot] ?? "").trim();
      const unit = COUNTDOWN_UNITS.find(([, re]) => re.test(text))?.[0];
      if (unit) tokens.push({ unit });
      else if (/^\d+$/.test(text)) tokens.push({ el: t.parentNode });
    }
    const labelFirst = tokens[0]?.unit !== undefined;
    let pending = [];
    let current = null;
    for (const token of tokens) {
      if (token.unit && labelFirst) current = token.unit;
      else if (token.unit) {
        assign(block, pending, token.unit);
        pending = [];
      } else if (labelFirst) {
        if (current) assign(block, [token.el], current);
      } else pending.push(token.el);
    }
  }
  return marked;
}

/**
 * Form RSVP trong mẫu CANVAS là ảnh chụp widget Ant Design: radio không có name, ô số người là combobox chỉ đọc.
 * Đặt tên trường theo runtime (name, attendance, guestCount), thay combobox bằng <select> thật, thêm dòng trạng thái.
 */
function normalizeForms(card) {
  let forms = 0;
  for (const form of [...walk(card)]) {
    if (form.tagName !== "form") continue;
    forms += 1;
    setAttr(form, "data-wedding-rsvp", "");
    for (const n of [...walk(form)]) {
      if (n.tagName !== "input") continue;
      const name = attr(n, "name") ?? "";
      if (/name$/i.test(name)) {
        setAttr(n, "name", "name");
        setAttr(n, "required", "");
        setAttr(n, "maxlength", "80");
      } else if (attr(n, "type") === "radio" && !name) setAttr(n, "name", "attendance");
      else if (attr(n, "readonly") !== undefined && classes(n).includes("ant-select-input")) {
        const select = element("select", { name: "guestCount", class: "zl-guest-count", "aria-label": "Số người tham dự" });
        for (let i = 1; i <= 10; i++) append(select, element("option", { value: String(i) }, [textNode(String(i))]));
        replaceNode(n, select);
      }
    }
    const submit = find(form, (n) => n.tagName === "button" && attr(n, "type") === "submit");
    const status = element("p", { "data-wedding-form-status": "", role: "status", class: "zl-form-status" });
    if (submit) {
      const list = submit.parentNode.childNodes;
      status.parentNode = submit.parentNode;
      list.splice(list.indexOf(submit) + 1, 0, status);
    } else append(form, status);
  }
  return forms;
}

async function importTemplate(id) {
  const dir = path.join(SRC, id);
  const manifest = await readJson(path.join(dir, "template.manifest.json"));
  if (manifest.status !== "complete") throw new Error(`trạng thái crawl "${manifest.status}"`);
  const config = await readJson(path.join(dir, "config.json"));
  const source = await readJson(path.join(dir, "raw", "source-metadata.json"), {});
  const doc = parse(await readFile(path.join(dir, "layout.hbs"), "utf8"));

  const html = find(doc, (n) => n.tagName === "html");
  const head = children(html).find((n) => n.tagName === "head");
  const body = children(html).find((n) => n.tagName === "body");
  const card = find(body, (n) => classes(n).includes("zl-feed-card"));
  if (!head || !body || !card) throw new Error("không tìm thấy khung thiệp .zl-feed-card");

  // Ảnh đại diện của mẫu nằm ở thanh bên ZenLove – lấy trước khi bỏ khung
  const coverNode = find(body, (n) => classes(n).includes("zl-feed-info-cover"));
  const coverSrc = coverNode ? attr(coverNode, "src") ?? "" : "";
  const coverMedia = /x-source-media '((?:bg-)?media-\d+)'/.exec(coverSrc)?.[1];
  const cover = coverMedia ? config.extensions?.["x-source-media"]?.[coverMedia]?.src : coverSrc;
  const thumbnail = typeof cover === "string" && /^\.?\/?assets\//.test(cover) ? cover.replace(/^\.?\//, "") : null;

  head.childNodes = children(head).filter(keepHeadNode);
  // @font-face tải font ở chế độ CORS → preload phải cùng chế độ, nếu không trình duyệt tải font hai lần
  for (const node of children(head)) if (node.tagName === "link" && attr(node, "rel") === "preload") setAttr(node, "crossorigin", "anonymous");
  // Nút nhạc gốc của mẫu CANVAS (JS ZenLove không chạy) → để public/zl/runtime.js điều khiển, không thêm nút thứ hai
  const musicToggle = find(body, (n) => classes(n).includes("audio-toggle") && n.parentNode && attr(n.parentNode, "id") === "audio-control-wrapper");
  if (musicToggle) setAttr(musicToggle, "data-wedding-music-toggle", "");
  for (const node of [...walk(body)]) {
    if (!node.tagName) continue;
    const c = classes(node);
    // popup-wrapper: popup (vd. nhắc xác nhận tham dự) bị chụp lúc đang mở – trạng thái tạm, không phải nội dung thiệp
    if (
      c.includes("zl-feed-chrome") ||
      c.includes("template-preview-actions") ||
      c.includes("popup-wrapper") ||
      node.tagName === "next-route-announcer"
    ) {
      removeNode(node);
    }
  }

  const slots = config.extensions?.["x-source-slots"] ?? {};
  const credits = removeCredits(card, slots);
  const actions = markActions(card, slots);
  const forms = normalizeForms(card);
  const countdownCells = markCountdowns(card, slots);
  const { calendars, inside: calendarSlots } = markCalendars(card, slots);
  const cardSlots = readingOrder(card, manifest.engine, collectRefs(card, SLOT_RE));
  const cardMedia = collectRefs(card, MEDIA_RE);

  // Liên kết chữ ↔ dữ liệu thiệp. Không liên kết: ô đếm ngược, lịch tháng (runtime ghi), chữ "Quý Khách" (tên khách)
  const dynamic = new Set(calendarSlots);
  for (const n of walk(card)) if (n.tagName && attr(n, "data-countdown-unit") !== undefined) for (const id of slotsIn(n)) dynamic.add(id);
  const { bindings, summary, couple, eventTitles } = inferBindings(
    cardSlots.map((id) => ({
      id,
      sample: String(slots[id] ?? ""),
      excluded: dynamic.has(id) || GUEST_RE.test(String(slots[id] ?? "").trim()),
    })),
  );
  // Ảnh cưới mẫu (ảnh cặp đôi khác) → thay bằng ảnh trong album của thiệp
  const photoMedia = [...new Set([...cardMedia, ...collectRefs(head, MEDIA_RE)])];
  let photos = await classifyPhotos(config, photoMedia, dir);

  // Hiệu chỉnh tay (scripts/zl-bindings.overrides.json)
  const fix = OVERRIDES[id] ?? {};
  validateFix(fix, cardSlots, photoMedia);
  for (const [slot, value] of Object.entries(fix)) {
    if (slot.startsWith("$")) continue;
    if (value === null) delete bindings[slot];
    else bindings[slot] = { ...value, k: value.k ?? "manual" };
  }
  photos = [...new Set([...photos.filter((m) => !(fix.$photosRemove ?? []).includes(m)), ...(fix.$photosAdd ?? [])])];
  const maps = markMaps(card, manifest.engine, bindings);
  const groups = slotGroups(card, bindings);
  const layout = serialize(doc);
  Handlebars.precompile(layout); // lỗi cú pháp → báo ngay lúc import, không phải lúc khách mở thiệp

  const outDir = path.join(OUT, id);
  const tmpDir = `${outDir}.tmp`;
  await rm(tmpDir, { recursive: true, force: true });
  await mkdir(tmpDir, { recursive: true });
  const bytes = await copyAssets(path.join(dir, "assets"), tmpDir);
  const { $schema, ...cleanConfig } = config;
  const meta = {
    id,
    name: manifest.name || source.name || id,
    engine: manifest.engine,
    description: plain(source.description),
    thumbnail,
    slots: cardSlots.map((slot) => ({ id: slot, sample: String(slots[slot] ?? ""), group: groups[slot] ?? "content" })),
    /** Tên các sự kiện theo tiêu đề khối của mẫu (sự kiện 1, 2…) – form ghi rõ ô nào hiện ở đâu */
    eventTitles,
    /** Mẫu có dùng thông tin nhà trai/nhà gái (cha mẹ, địa chỉ) không */
    usesFamily: Object.values(bindings).some((b) => /{(groom|bride)(Father|Mother|Address|Place)/.test(b.t)),
    /** Số sự kiện mẫu hiển thị */
    eventCount: Math.max(1, ...Object.values(bindings).map((b) => (b.e ?? 0) + 1)),
    guestSlots: cardSlots.filter((slot) => GUEST_RE.test(String(slots[slot] ?? "").trim())),
    // Chỉ dòng lời mời ngắn; đoạn cảm ơn dài nhắc "Quý Khách" nhiều lần thì giữ nguyên
    guestInline: cardSlots.filter((slot) => {
      const text = String(slots[slot] ?? "").trim();
      return !GUEST_RE.test(text) && text.length <= 60 && GUEST_INLINE_RE.test(text);
    }),
    media: cardMedia,
    /** Số nút đã gắn hành động (RSVP/lời chúc/bản đồ) và số form RSVP đã chuẩn hoá */
    actions,
    forms,
    /** Số ô số của đồng hồ đếm ngược đã gắn đơn vị */
    countdownCells,
    /** Số lịch tháng dựng lại theo ngày cưới */
    calendars,
    /** slot → mẫu chữ có token ({groom}, {d}/{M}/{yyyy}, {HH}:{mm}, {ld}…) – src/lib/zl/bindings.ts */
    bindings,
    bindingSummary: summary,
    /** Tên mẫu đã nhận ra (các biến thể) – để soát kết quả nhận diện */
    sampleCouple: couple,
    /** Ảnh cưới mẫu theo thứ tự xuất hiện → ảnh trong album của thiệp */
    photos,
    /** Bản đồ (data-zl-map theo thứ tự) → ô địa chỉ hiện cạnh bản đồ; runtime nhúng bản đồ theo chữ của ô đó */
    maps,
    /** Số khối ghi công nền tảng gốc đã bỏ */
    credits,
    /** Slot do runtime tự ghi (ô lịch tháng, ô đếm ngược) – không liên kết, không cần sửa */
    dynamicSlots: [...dynamic],
    source: { slug: manifest.slug, url: manifest.source?.detailUrl, normalizedAt: manifest.normalizedAt },
    importedAt: new Date().toISOString(),
  };
  await writeFile(path.join(tmpDir, "card.hbs"), layout);
  await writeFile(path.join(tmpDir, "config.json"), JSON.stringify(cleanConfig));
  await writeFile(path.join(tmpDir, "meta.json"), JSON.stringify(meta, null, 2));
  await swapDir(tmpDir, outDir);
  return { meta, bytes };
}

const ids = (await readdir(SRC, { withFileTypes: true }))
  .filter((e) => e.isDirectory() && ID_RE.test(e.name) && (!ONLY.length || ONLY.includes(e.name)))
  .map((e) => e.name)
  .sort();

console.log(`Nguồn: ${SRC}\nĐích:  ${OUT}\n`);
const OVERRIDES = await readOverrides();
await mkdir(OUT, { recursive: true });

const previous = await readJson(path.join(OUT, "index.json"), []);
const index = new Map(previous.map((t) => [t.id, t]));
let total = 0;
let failed = 0;
for (const id of ids) {
  try {
    const { meta, bytes } = await importTemplate(id);
    index.set(id, { id, name: meta.name, engine: meta.engine, thumbnail: meta.thumbnail, description: meta.description });
    total += bytes;
    console.log(
      `✓ ${id.padEnd(32)} ${String(meta.slots.length).padStart(3)} chữ · ${String(meta.media.length).padStart(3)} ảnh · ` +
        `${meta.forms} form · ${meta.actions} nút · ${meta.maps.length} bản đồ · bỏ ${meta.credits} ghi công · ${meta.countdownCells} ô đếm ngược · ${meta.calendars} lịch · ` +
        `liên kết ${Object.keys(meta.bindings).length} chữ, ${meta.photos.length} ảnh · ${(bytes / 1e6).toFixed(1)} MB mới`,
    );
  } catch (error) {
    failed += 1;
    console.error(`✗ ${id}: ${error.message}`);
  }
}

const list = [...index.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
await writeFile(path.join(OUT, "index.json"), JSON.stringify(list, null, 2));
console.log(`\n${ids.length - failed}/${ids.length} mẫu · ${(total / 1e6).toFixed(0)} MB đã ghi · index.json có ${list.length} mẫu`);
if (failed) process.exitCode = 1;
