// Liên kết chữ trên thiệp mẫu ZenLove ↔ dữ liệu thiệp (scripts/zl-bindings.mjs suy ra lúc import, lưu ở meta.json).
// Dùng được ở cả client (khung xem trước cập nhật ngay khi sửa form) và server (render thiệp).
import type { InvitationEvent } from "@/lib/invitation";
import { availableWidths, photoSrc, type PhotoView } from "@/lib/photo-urls";
import { photoIdOf } from "./overrides";

/** t: mẫu chữ có token ("Ngày {d} tháng {M} năm {yyyy}"); e: sự kiện thứ mấy; u: viết hoa cả chuỗi; k: loại (để hiển thị) */
export type ZlBinding = { t: string; e?: number; u?: boolean; k?: string };

export type ZlBindingSource = {
  groomName: string;
  brideName: string;
  groomFamily: string;
  brideFamily: string;
  events: InvitationEvent[];
};

export const BINDING_LABELS: Record<string, string> = {
  name: "tên cô dâu / chú rể",
  family: "thông tin nhà trai / nhà gái",
  date: "ngày giờ sự kiện",
  lunar: "ngày âm lịch",
  place: "địa điểm / địa chỉ",
  manual: "dữ liệu thiệp",
};

// ---------- Âm lịch (thuật toán Hồ Ngọc Đức, múi giờ +7) ----------

const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];

function jdFromDate(dd: number, mm: number, yy: number) {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  if (jd < 2299161) jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  return jd;
}

function newMoon(k: number) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return jd1 + C1 - deltat;
}

function sunLongitude(jdn: number) {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - Math.PI * 2 * Math.floor(L / (Math.PI * 2));
  return L;
}

const TZ = 7;
const newMoonDay = (k: number) => Math.floor(newMoon(k) + 0.5 + TZ / 24);
const sunLongitudeSector = (jdn: number) => Math.floor((sunLongitude(jdn - 0.5 - TZ / 24) / Math.PI) * 6);

function lunarMonth11(yy: number) {
  const k = Math.floor((jdFromDate(31, 12, yy) - 2415021) / 29.530588853);
  const nm = newMoonDay(k);
  return sunLongitudeSector(nm) >= 9 ? newMoonDay(k - 1) : nm;
}

function leapMonthOffset(a11: number) {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last;
  let i = 1;
  let arc = sunLongitudeSector(newMoonDay(k + i));
  do {
    last = arc;
    i++;
    arc = sunLongitudeSector(newMoonDay(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

/** Dương lịch → âm lịch Việt Nam */
export function solarToLunar(dd: number, mm: number, yy: number) {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = newMoonDay(k + 1);
  if (monthStart > dayNumber) monthStart = newMoonDay(k);
  let a11 = lunarMonth11(yy);
  let b11 = a11;
  let year: number;
  if (a11 >= monthStart) {
    year = yy;
    a11 = lunarMonth11(yy - 1);
  } else {
    year = yy + 1;
    b11 = lunarMonth11(yy + 1);
  }
  const day = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let leap = false;
  let month = diff + 11;
  if (b11 - a11 > 365) {
    const leapDiff = leapMonthOffset(a11);
    if (diff >= leapDiff) {
      month = diff + 10;
      if (diff === leapDiff) leap = true;
    }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) year -= 1;
  return { day, month, year, leap, canChi: `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}` };
}

// ---------- Định dạng ----------

const WEEKDAYS: Record<string, string[]> = {
  vi: ["chủ nhật", "thứ hai", "thứ ba", "thứ tư", "thứ năm", "thứ sáu", "thứ bảy"],
  vinum: ["chủ nhật", "thứ 2", "thứ 3", "thứ 4", "thứ 5", "thứ 6", "thứ 7"],
  vishort: ["cn", "t2", "t3", "t4", "t5", "t6", "t7"],
  en: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
  en3: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"],
};
const MONTHS_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function styled(text: string, style: string) {
  if (style === "upper") return text.toLocaleUpperCase("vi");
  if (style === "lower") return text.toLocaleLowerCase("vi");
  if (style === "title") return text.replace(/(^|\s)(\p{L})/gu, (_, s: string, c: string) => s + c.toLocaleUpperCase("vi"));
  return text.charAt(0).toLocaleUpperCase("vi") + text.slice(1);
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const ordinal = (d: number) => (d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th");

// Đầu dòng trong ô "Nhà trai"/"Nhà gái" (\b của JS không nhận chữ có dấu: "bà " không khớp /^bà\b/)
const FATHER_LINE = /^(ông|bố|cha)(?!\p{L})/iu;
const MOTHER_LINE = /^(bà|mẹ|má)(?!\p{L})/iu;
const ADDRESS_LINE = /^(địa chỉ|đ\/c|đc)(?!\p{L})/iu;

/** "Ông Trần Văn A\nBà Nguyễn Thị B\nĐịa chỉ: …" → cha, mẹ, địa chỉ */
function parseFamily(text: string) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // Có dòng "Ông …"/"Bà …" thì dòng còn lại không có tiền tố là địa chỉ (chỉ một cha/mẹ); không có thì theo thứ tự cha, mẹ, địa chỉ
  const prefixed = lines.some((l) => FATHER_LINE.test(l) || MOTHER_LINE.test(l));
  const father = lines.find((l) => FATHER_LINE.test(l)) ?? (prefixed ? undefined : lines.find((l) => !ADDRESS_LINE.test(l)));
  const mother = lines.find((l) => MOTHER_LINE.test(l)) ?? (prefixed ? undefined : lines.find((l) => l !== father && !ADDRESS_LINE.test(l)));
  const addressLine = lines.find((l) => ADDRESS_LINE.test(l)) ?? lines.find((l) => l !== father && l !== mother);
  const strip = (l?: string) => l?.replace(/^(ông|bà|bố|mẹ|cha|má)(?!\p{L})\s*[:.]?\s*/iu, "").trim() || undefined;
  return {
    father: strip(father),
    mother: strip(mother),
    address: addressLine?.replace(/^(địa chỉ|đ\/c|đc)(?!\p{L})\s*:?\s*/iu, "").trim() || undefined,
  };
}

/** Ngày âm của sự kiện: lấy từ ô "Ngày âm lịch" nếu admin nhập dạng "ngày X tháng Y (năm Z)", không thì tự tính */
function lunarOf(event: InvitationEvent, solar: { y: number; m: number; d: number }) {
  const computed = solarToLunar(solar.d, solar.m, solar.y);
  const typed = /ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})(\s*nhuận)?(?:.*?năm\s+(\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+))?/iu.exec(event.lunar ?? "");
  return typed
    ? { day: Number(typed[1]), month: Number(typed[2]), leap: Boolean(typed[3]), year: computed.year, canChi: typed[4] ?? computed.canChi }
    : computed;
}

/** Buổi trong ngày theo giờ 24h ("05:30 chiều") */
const dayPart = (hour: number) => (hour < 11 ? "sáng" : hour < 13 ? "trưa" : hour < 18 ? "chiều" : "tối");

/** Số ngày từ hôm nay (giờ Việt Nam) tới ngày sự kiện, không âm */
function daysUntil(solar: { y: number; m: number; d: number }) {
  const vn = new Date(Date.now() + 7 * 3600_000);
  const today = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate());
  return Math.max(0, Math.round((Date.UTC(solar.y, solar.m - 1, solar.d) - today) / 86_400_000));
}

type Ctx = { src: ZlBindingSource; families: Record<"groom" | "bride", ReturnType<typeof parseFamily>> };

/** Giá trị một token; undefined = thiếu dữ liệu (giữ chữ mẫu cho cả slot) */
function tokenValue(token: string, binding: ZlBinding, ctx: Ctx): string | undefined {
  const [name, a, b] = token.split(":");
  const { src } = ctx;
  if (name === "groom") return src.groomName.trim() || undefined;
  if (name === "bride") return src.brideName.trim() || undefined;
  const family = /^(groom|bride)(Father|Mother|Address)$/.exec(name);
  if (family) {
    const side = ctx.families[family[1] as "groom" | "bride"];
    const value = family[2] === "Father" ? side.father : family[2] === "Mother" ? side.mother : side.address;
    if (!value) return undefined;
    return a === "prefixed" ? `${family[2] === "Father" ? "Ông" : "Bà"} ${value}` : value;
  }

  const event = src.events[binding.e ?? 0] ?? src.events[0];
  // Địa điểm nhà trai/nhà gái (mục "Địa điểm tổ chức"): địa chỉ trong ô Nhà trai/Nhà gái, chưa nhập thì địa chỉ sự kiện
  const place = /^(groom|bride)Place$/.exec(name);
  if (place) return ctx.families[place[1] as "groom" | "bride"].address || event?.address.trim() || undefined;
  if (!event) return undefined;
  if (name === "address") return event.address.trim() || undefined;
  if (name === "venue") return event.venue.trim() || undefined;

  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(event.date ?? "");
  const time = /^(\d{2}):(\d{2})$/.exec(event.time ?? "");
  const solar = date ? { y: Number(date[1]), m: Number(date[2]), d: Number(date[3]) } : null;
  const hour = time ? Number(time[1]) : null;
  switch (name) {
    case "d": return solar ? String(solar.d) : undefined;
    case "dd": return solar ? pad2(solar.d) : undefined;
    case "M": return solar ? String(solar.m) : undefined;
    case "MM": return solar ? pad2(solar.m) : undefined;
    case "yyyy": return solar ? String(solar.y) : undefined;
    case "yy": return solar ? pad2(solar.y % 100) : undefined;
    case "daysLeft": return solar ? String(daysUntil(solar)) : undefined;
    case "wd": return solar ? styled(WEEKDAYS[a]?.[new Date(Date.UTC(solar.y, solar.m - 1, solar.d)).getUTCDay()] ?? "", b ?? "sentence") : undefined;
    case "mon": return solar ? styled(a === "en3" ? MONTHS_EN[solar.m - 1].slice(0, 3) : MONTHS_EN[solar.m - 1], b ?? "title") : undefined;
    case "ord": return solar ? styled(ordinal(solar.d), a ?? "lower") : undefined;
    case "H": return hour === null ? undefined : String(hour);
    case "HH": return hour === null ? undefined : pad2(hour);
    case "h": return hour === null ? undefined : String(hour % 12 || 12);
    case "hh": return hour === null ? undefined : pad2(hour % 12 || 12);
    case "mm": return time ? time[2] : undefined;
    // {ap:upper} "PM" · {ap:lower:dot} "p.m." · {ap:vi} "SA"/"CH"
    case "ap":
      if (hour === null) return undefined;
      if (a === "vi") return hour < 12 ? "SA" : "CH";
      return styled(b === "dot" ? (hour < 12 ? "a.m." : "p.m.") : hour < 12 ? "am" : "pm", a ?? "upper");
    case "dp": return hour === null ? undefined : styled(dayPart(hour), a ?? "lower");
  }
  if (!solar) return undefined;
  const lunar = lunarOf(event, solar);
  switch (name) {
    case "ld": return String(lunar.day);
    case "ldd": return pad2(lunar.day);
    // Tháng nhuận: "tháng 5 nhuận" (không thì hai ngày khác nhau hiện cùng một ngày âm)
    case "lM": return `${lunar.month}${lunar.leap ? " nhuận" : ""}`;
    case "lMM": return `${pad2(lunar.month)}${lunar.leap ? " nhuận" : ""}`;
    case "lyear": return lunar.canChi;
    case "lyyyy": return String(lunar.year);
  }
  return undefined;
}

/** Chữ của các slot có liên kết, theo dữ liệu thiệp. Slot thiếu dữ liệu không có trong kết quả (giữ chữ mẫu) */
export function boundSlots(bindings: Record<string, ZlBinding>, src: ZlBindingSource): Record<string, string> {
  const ctx: Ctx = { src, families: { groom: parseFamily(src.groomFamily), bride: parseFamily(src.brideFamily) } };
  const out: Record<string, string> = {};
  for (const [slot, binding] of Object.entries(bindings)) {
    let missing = false;
    const text = binding.t.replace(/\{([^{}]+)\}/g, (_, token: string) => {
      const value = tokenValue(token, binding, ctx);
      if (value === undefined) missing = true;
      return value ?? "";
    });
    if (!missing) out[slot] = binding.u ? text.toLocaleUpperCase("vi") : text;
  }
  return out;
}

/**
 * Ảnh album đưa vào chỗ ảnh cưới mẫu: bỏ ảnh đang dùng cho "Thay ảnh" (ảnh đó chỉ nằm đúng chỗ được thay).
 * Mọi ảnh album đều đã dùng cho "Thay ảnh" → vẫn xoay vòng cả album (không để lộ ảnh cưới mẫu của người khác)
 */
export function cyclePhotos(photos: PhotoView[], mediaOverrides: Record<string, string>) {
  const used = new Set(Object.values(mediaOverrides).map(photoIdOf));
  const rest = photos.filter((p) => !used.has(p.id));
  return rest.length ? rest : photos;
}

/** Ảnh cưới mẫu → ảnh trong album của thiệp (ảnh cover trước, lặp lại khi album ít ảnh hơn chỗ trong mẫu) */
export function boundPhotos(photoSlots: string[], photos: PhotoView[], coverId?: string | null): Record<string, string> {
  if (!photos.length) return {};
  const ordered = [...photos].sort((a, b) => Number(b.id === coverId) - Number(a.id === coverId));
  const src = (p: PhotoView) => {
    const widths = availableWidths(p.width);
    return photoSrc(p.id, widths.includes(1600) ? 1600 : widths[widths.length - 1]);
  };
  return Object.fromEntries(photoSlots.map((slot, i) => [slot, src(ordered[i % ordered.length])]));
}

/**
 * Lịch tháng của sự kiện chính cho runtime: ngày cưới, số ngày, thứ của ngày 1, ngày âm từng ngày ("1/11" khi mùng 1),
 * marks = các ngày được đánh dấu (sự kiện chính + sự kiện khác cùng tháng)
 */
export function calendarData(event: InvitationEvent | undefined, others: InvitationEvent[] = []) {
  const parse = (e?: InvitationEvent) => /^(\d{4})-(\d{2})-(\d{2})$/.exec(e?.date ?? "");
  const date = parse(event);
  if (!date) return null;
  const [y, m, d] = [Number(date[1]), Number(date[2]), Number(date[3])];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lunar = Array.from({ length: days }, (_, i) => {
    const l = solarToLunar(i + 1, m, y);
    return l.day === 1 ? `${l.day}/${l.month}` : String(l.day);
  });
  const marks = [d];
  for (const other of others) {
    const o = parse(other);
    if (o && Number(o[1]) === y && Number(o[2]) === m && !marks.includes(Number(o[3]))) marks.push(Number(o[3]));
  }
  return { year: y, month: m, day: d, days, firstWeekday: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), lunar, marks };
}
