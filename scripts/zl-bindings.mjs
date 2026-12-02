// Suy ra "liên kết" giữa chữ trên thiệp mẫu ZenLove và dữ liệu thiệp (tên, ngày giờ, âm lịch, địa chỉ, cha mẹ) từ chữ mẫu.
// Mẫu là bản chụp HTML: chữ là slot theo vị trí (text-0001…), không có thông tin chữ nào là tên/ngày → nhận diện theo nội dung:
// cặp tên quanh "&", ngày giờ theo đúng định dạng mẫu ("Ngày 20 tháng 5 năm 2026", "16h30 - Thứ Bảy", "13.09.2027"…).
// Kết quả: { slot: { t: "Ngày {d} tháng {M} năm {yyyy}", e: 0, u: true } } – áp bằng src/lib/zl/bindings.ts.
// Chỗ nhận diện sai của từng mẫu sửa trong scripts/zl-bindings.overrides.json. Dùng bởi scripts/zl-import.mjs.

const WD_VI = ["chủ nhật", "thứ hai", "thứ ba", "thứ tư", "thứ năm", "thứ sáu", "thứ bảy"];
const WD_VI_NUM = ["chủ nhật", "thứ 2", "thứ 3", "thứ 4", "thứ 5", "thứ 6", "thứ 7"];
const WD_VI_SHORT = ["cn", "t2", "t3", "t4", "t5", "t6", "t7"];
const WD_EN = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MON_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const CAN = "Giáp|Ất|Bính|Đinh|Mậu|Kỷ|Canh|Tân|Nhâm|Quý";
const CHI = "Tý|Sửu|Dần|Mão|Thìn|Tỵ|Ngọ|Mùi|Thân|Dậu|Tuất|Hợi";

const L = "\\p{L}";
const UP = "\\p{Lu}";
/** So sánh: NFC (một số mẫu lưu tiếng Việt dạng tổ hợp NFD), gộp mọi khoảng trắng */
const norm = (s) => String(s ?? "").normalize("NFC").replace(/ /g, " ").replace(/\s+/g, " ").trim();
/** Mẫu chữ đầu ra: NFC, giữ xuống dòng của mẫu */
const tidy = (s) => String(s ?? "").normalize("NFC").replace(/ /g, " ").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").trim();
const low = (s) => norm(s).toLowerCase();
const isUpper = (s) => /\p{L}/u.test(s) && s === s.toUpperCase() && s !== s.toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Kiểu chữ của một từ mẫu: title ("Thứ Bảy"), sentence ("Thứ bảy"), lower, upper */
function caseStyle(text) {
  if (isUpper(text)) return "upper";
  const words = norm(text).split(" ");
  if (words.every((w) => !/\p{L}/u.test(w) || w[0] === w[0].toUpperCase())) return "title";
  if (words[0] && words[0][0] === words[0][0].toUpperCase()) return "sentence";
  return "lower";
}

// ---------- Tên người ----------

const GROOM_ROLE_RE = /^(chú rể|groom|the groom|trưởng nam|thứ nam|út nam|con trai)$/i;
const BRIDE_ROLE_RE = /^(cô dâu|bride|the bride|trưởng nữ|thứ nữ|út nữ|con gái)$/i;
const ROLE_RE = /^(chú rể|cô dâu|trưởng nam|thứ nam|út nam|trưởng nữ|thứ nữ|út nữ|con trai|con gái|groom|bride|the groom|the bride|nhà trai|nhà gái)$/i;
// Không có "Vinh", "Huế" – trùng tên người (Thanh Vinh…)
const PROVINCES =
  "hà nội|hồ chí minh|sài gòn|hải phòng|đà nẵng|cần thơ|an giang|bà rịa|vũng tàu|bắc giang|bắc kạn|bạc liêu|bắc ninh|bến tre|bình định|bình dương|bình phước|bình thuận|cà mau|cao bằng|đắk lắk|đắk nông|điện biên|đồng nai|đồng tháp|gia lai|hà giang|hà nam|hà tĩnh|hải dương|hậu giang|hòa bình|hưng yên|khánh hòa|kiên giang|kon tum|lai châu|lâm đồng|lạng sơn|lào cai|long an|nam định|nghệ an|ninh bình|ninh thuận|phú thọ|phú yên|quảng bình|quảng nam|quảng ngãi|quảng ninh|quảng trị|sóc trăng|sơn la|tây ninh|thái bình|thái nguyên|thanh hóa|thừa thiên|tiền giang|trà vinh|tuyên quang|vĩnh long|vĩnh phúc|yên bái|nha trang|đà lạt|biên hòa|buôn ma thuột";
const PROVINCE_RE = new RegExp(`(?<![\\p{L}])(${PROVINCES})(?![\\p{L}])`, "iu");
// Cụm chữ của giao diện thiệp, viết hoa như tên người
const LABELS = new Set(
  "địa điểm|xác nhận|thông tin|lễ cưới|tiệc cưới|nhà trai|nhà gái|mừng cưới|lời chúc|chỉ đường|khách sạn|thiệp mời|thư mời|hôn lễ|thành hôn|lễ thành hôn|vu quy|lễ vu quy|tân hôn|báo hỷ|trân trọng|kính mời|cảm ơn|hạnh phúc|nhạc nền|quà mừng|lịch trình|album ảnh|câu chuyện|tình yêu|xem thiệp|mở thiệp|ông bà|chú rể|cô dâu|tư gia|nhà hàng|bản đồ|thời gian|đếm ngược|lời mời|tiệc mừng|đón khách|khai tiệc|tên khách mời|họ và tên|năm mới".split("|"),
);
// Không có "a"/"an" ("Gia An"), "my" ("Hoài My") – là tên người Việt
const EN_WORDS = /^(the|of|and|our|love|life|date|save|wedding|invitation|story|day|thank|you|me|we|are|is|with|for|to|in|on|at|forever|together|just|married|letter|gallery|timeline|countdown|location|about|us|bride|groom|happy|ever|after|studio|online|design|google|map|maps|apple)$/i;
// Gợi ý giới tính theo tên gọi (chữ cuối) phổ biến – chỉ cộng điểm, không quyết định một mình
const FEMALE_GIVEN = new Set("trang lan hà vy nhi linh hương châu quyên nhung thảo oanh mai ngân thủy thúy thuý hạnh yến trâm hiền thư như quỳnh trúc my mỹ giang hằng phương nga loan uyên hoa huyền chi ly thy vân ánh nhàn diệp lam thơ xiaomei".split(" "));
const MALE_GIVEN = new Set("hải mạnh đức tuấn dũng hùng cường quân khang long minh bách đạt phúc kiên thành vinh tùng nam sơn huy khoa trung lâm phong hiếu thắng hưng thiện đăng tài khải việt quang duy toàn hiệp lực chiến thịnh hoàng xiaoman".split(" "));
// Từ của nhãn/câu chữ giao diện, không có trong tên người ("GỬI QUÀ MỪNG CƯỚI", "Ngày sự kiện", "Thiệp cưới online")
const NOT_NAME_WORDS = /^(ông|bà|thứ|chủ|cưới|mừng|quà|ngày|tháng|sự|kiện|thiệp|thiết|kế|lễ|tiệc|chúc|mời|gửi|xác|nhận|địa|điểm|đường|khách|sạn|nhà|trai|gái|hàng|hôn|đón|khai|tại|vào|lúc|của|và|cùng|miễn|phí|xem|mở|chỉ|bản|đồ|lịch|trình|album|ảnh|nhạc|nền|trân|báo|tin|hỷ)$/i;

const looksLikeName = (s) => {
  const t = norm(s);
  if (!t || t.length > 32 || /\d/.test(t) || ROLE_RE.test(t) || PROVINCE_RE.test(t) || LABELS.has(t.toLowerCase())) return false;
  const words = t.split(" ");
  if (words.length < 2 || words.length > 5) return false;
  if (words.some((w) => EN_WORDS.test(w) || NOT_NAME_WORDS.test(w))) return false;
  // Chữ đầu viết hoa; các chữ sau viết hoa hoặc thường ("Hải anh" vẫn là tên)
  return words.every((w) => new RegExp(`^${L}+$`, "u").test(w)) && new RegExp(`^${UP}`, "u").test(words[0]);
};
const PARENT_LABEL_RE = /^(ông\s*bà|ông\s*&\s*bà|ông\s*\/\s*bà|bố mẹ|cha mẹ)$/iu;
// Từ chỉ vai trò, không có trong họ tên
const ROLE_WORDS = /^(ông|bà|bố|mẹ|cha|nhà|trai|gái|chú|rể|cô|dâu|groom|bride|the)$/i;
/** Họ tên người (không bắt buộc viết hoa – mẫu có "hồng thư"): 2–6 chữ cái, không phải nhãn/vai trò */
const looksLikePersonAnyCase = (s) => {
  const t = norm(s);
  const words = t.split(" ");
  if (words.length < 2 || words.length > 6 || ROLE_RE.test(t) || PARENT_LABEL_RE.test(t) || LABELS.has(t.toLowerCase())) return false;
  return words.every((w) => new RegExp(`^${L}+$`, "u").test(w) && !ROLE_WORDS.test(w) && !EN_WORDS.test(w));
};
/** Tên người trong khối cha mẹ: như trên, chữ đầu viết hoa (tên có "My", "Tâm", "Long An"… vẫn hợp lệ) */
const looksLikePerson = (s) => looksLikePersonAnyCase(s) && new RegExp(`^${UP}`, "u").test(norm(s));

/** "Ông Trần Văn A" · "Bà: Lê Thị B" · "Mẹ : Mẹ chú rể" – phần đầu giữ nguyên, phần tên lấy từ form */
const PARENT_PREFIX_RE = /^((ông|bà|bố|mẹ|cha|ba|má)\s*[:.]?\s+|(ông|bà|bố|mẹ|cha|ba|má)\s*[:.]\s*)(\p{L}[\p{L} ]{1,48})$/iu;
const FATHER_PREFIX = /^(ông|bố|cha|ba)$/i;

/**
 * Cặp tên mẫu (chú rể, cô dâu) – chấm điểm từng tên ứng viên:
 * đứng trước/sau "&" (chú rể trước), cạnh nhãn "Chú rể"/"Cô dâu", lặp lại nhiều lần trong thiệp, chữ lót "Văn"/"Thị".
 */
function findCouple(list) {
  const cand = new Map();
  const add = (sample, groom = 0, bride = 0) => {
    const key = low(sample);
    const c = cand.get(key) ?? { groom: 0, bride: 0, count: 0 };
    c.groom += groom;
    c.bride += bride;
    cand.set(key, c);
    return c;
  };
  const nameAt = (i) => (list[i] && looksLikeName(list[i].sample) ? list[i] : null);

  list.forEach((s, i) => {
    const t = norm(s.sample);
    if (looksLikeName(t)) add(t).count += 1;
    // "A & B" trong một slot ("A - B" dễ nhầm địa danh → điểm thấp)
    const inSlot = t.match(new RegExp(`^(${UP}[\\p{L} ]*?)\\s+(&|và|-|–|♥|❤)\\s+(${UP}[\\p{L} ]*?)$`, "u"));
    if (inSlot && looksLikeName(inSlot[1]) && looksLikeName(inSlot[3])) {
      const w = /^[-–]$/.test(inSlot[2]) ? 1 : 3;
      add(inSlot[1], w, 0);
      add(inSlot[3], 0, w);
    }
    // Slot "&" giữa hai tên (bỏ qua nhãn "Trưởng nam"/"Út nữ" xen giữa); không có thì hai tên liền trước / liền sau
    if (/^(&|và|and)$/i.test(t)) {
      const prev = nameAt(i - 1) ?? (ROLE_RE.test(norm(list[i - 1]?.sample)) ? nameAt(i - 2) : null);
      const next = nameAt(i + 1) ?? (ROLE_RE.test(norm(list[i + 1]?.sample)) ? nameAt(i + 2) : null);
      if (prev && next) {
        add(prev.sample, 4, 0);
        add(next.sample, 0, 4);
      } else if (nameAt(i - 2) && nameAt(i - 1)) {
        add(list[i - 2].sample, 2, 0);
        add(list[i - 1].sample, 0, 2);
      } else {
        // Hai người khác nhau trong 3 slot liền sau ("& | Nguyễn Thị Ngân | NGUYỄN NGÂN | HOÀNG BÁCH")
        const after = [1, 2, 3].map((d) => nameAt(i + d)).filter(Boolean);
        const first = after[0];
        const second = first && after.find((x) => low(x.sample).split(" ").at(-1) !== low(first.sample).split(" ").at(-1));
        if (first && second) {
          add(first.sample, 2, 0);
          add(second.sample, 0, 2);
        }
      }
    }
    // Nhãn vai trò cạnh tên: nhãn có thể đứng trước hoặc sau tên → cộng cho cả hai bên, ghép cặp tối ưu bên dưới tự phân định
    const role = GROOM_ROLE_RE.test(t) ? "groom" : BRIDE_ROLE_RE.test(t) ? "bride" : null;
    if (role) {
      for (const near of [nameAt(i + 1), nameAt(i - 1)]) if (near) add(near.sample, role === "groom" ? 2 : 0, role === "bride" ? 2 : 0);
    }
    // "Cô dâu - Ngọc Châu" / "Chú rể: Tuấn Anh" trong một slot
    const labeled = t.match(new RegExp(`^(chú rể|cô dâu|groom|bride)\\s*[-–:]\\s*(${UP}[\\p{L} ]*)$`, "iu"));
    if (labeled && looksLikeName(labeled[2])) add(labeled[2], /chú rể|groom/i.test(labeled[1]) ? 5 : 0, /cô dâu|bride/i.test(labeled[1]) ? 5 : 0);
  });
  if (!cand.size) return null;

  // Lặp lại trong câu ("… lễ cưới của Hữu Quân, Thị Anh") và giới tính (chữ lót Văn/Thị hoặc tên gọi phổ biến, cộng một lần)
  const all = list.map((s) => low(s.sample)).join(" | ");
  for (const [key, c] of cand) {
    const mentions = all.split(key).length - 1;
    c.count = Math.max(c.count, mentions);
    if (c.groom + c.bride > 0 || c.count >= 2) {
      const given = key.split(" ").pop();
      if (/(^| )văn( |$)/.test(key) || MALE_GIVEN.has(given)) c.groom += 8;
      if (/(^| )thị( |$)/.test(key) || FEMALE_GIVEN.has(given)) c.bride += 8;
    }
  }
  // Tên cha mẹ (sau nhãn "Ông Bà") không phải cô dâu chú rể
  list.forEach((s, i) => {
    if (!PARENT_LABEL_RE.test(norm(s.sample))) return;
    for (const j of [i + 1, i + 2]) if (list[j]) cand.delete(low(list[j].sample));
  });
  // Cùng một người: tên đầy đủ ↔ tên ngắn ("mai đức hải" ↔ "đức hải"), hoặc cùng họ + tên ("nguyễn ngân" ↔ "nguyễn thị ngân")
  const samePerson = (a, b) => {
    if (a === b || a.endsWith(` ${b}`) || b.endsWith(` ${a}`)) return true;
    const [wa, wb] = [a.split(" "), b.split(" ")];
    return wa.length > 1 && wb.length > 1 && wa[0] === wb[0] && wa.at(-1) === wb.at(-1);
  };
  const score = (c, role) => (role === "groom" ? c.groom * 2 - c.bride : c.bride * 2 - c.groom) + Math.min(c.count, 4);
  // Ghép cặp có tổng điểm cao nhất (chọn từng người riêng lẻ dễ gán nhầm khi nhãn "Chú rể" đứng giữa hai tên)
  const eligible = [...cand].filter(([, c]) => c.groom + c.bride > 0 || c.count >= 2);
  let best = null;
  for (const [g, cg] of eligible) {
    for (const [b, cb] of eligible) {
      if (samePerson(g, b) || cg.groom + cb.bride === 0) continue;
      const total = score(cg, "groom") + score(cb, "bride");
      if (!best || total > best.total) best = { groom: g, bride: b, total };
    }
  }
  if (!best) return null;
  const { groom, bride } = best;

  // Biến thể của một người: tên đầy đủ/ngắn, và cách viết đảo/rút gọn có mọi chữ nằm trong tên đầy đủ ("tuấn trần" ⊂ "trần văn tuấn")
  const variants = (name, other) => {
    const same = [...cand.keys()].filter((k) => samePerson(k, name));
    const fullWords = new Set(same.concat(name).sort((a, b) => b.length - a.length)[0].split(" "));
    const subset = [...cand.keys()].filter((k) => {
      const w = k.split(" ");
      return w.length >= 2 && w.every((x) => fullWords.has(x)) && !samePerson(k, other);
    });
    return [...new Set([...same, ...subset, name])].sort((a, b) => b.length - a.length);
  };
  return { groom: variants(groom, bride), bride: variants(bride, groom) };
}

// ---------- Ngày giờ ----------

const pad2 = (n) => String(n).padStart(2, "0");
const zero = (raw) => raw.length === 2 && raw[0] === "0";
const validDate = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && (!y || (y >= 1990 && y <= 2100));
/** Một ngày đầy đủ dùng cùng kiểu đệm 0 cho ngày và tháng ("05.03.2027", không "5.03.2027") */
const padBoth = (d, m) => zero(d) || zero(m) || (d.length === 2 && m.length === 2);

function weekdayToken(word) {
  const w = low(word);
  const style = caseStyle(norm(word));
  if (WD_VI.includes(w)) return `{wd:vi:${style}}`;
  if (WD_VI_NUM.includes(w)) return `{wd:vinum:${style}}`;
  if (WD_VI_SHORT.includes(w)) return `{wd:vishort:${style}}`;
  if (WD_EN.includes(w)) return `{wd:en:${style}}`;
  if (WD_EN.some((x) => x.slice(0, 3) === w)) return `{wd:en3:${style}}`;
  return null;
}

function monthEnToken(word) {
  const w = low(word).replace(/\.$/, "");
  const style = caseStyle(norm(word));
  if (MON_EN.includes(w)) return { tok: `{mon:en:${style}}`, m: MON_EN.indexOf(w) + 1 };
  const i = MON_EN.findIndex((x) => x.slice(0, 3) === w || (w === "sept" && x === "september"));
  return i >= 0 ? { tok: `{mon:en3:${style}}`, m: i + 1 } : null;
}

const WD_WORD = `(?:chủ nhật|thứ hai|thứ ba|thứ tư|thứ năm|thứ sáu|thứ bảy|thứ [2-7]|sunday|monday|tuesday|wednesday|thursday|friday|saturday)`;
const MON_WORD = `(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\\.?`;
/** AM/PM (cả "A.M.") và buổi tiếng Việt sau giờ; không ăn vào chữ khác ("chiều" không phải "CH") */
const AP_RE = "(A\\.M\\.?|P\\.M\\.?|a\\.m\\.?|p\\.m\\.?|AM|PM|am|pm|Am|Pm|SA|CH)(?![\\p{L}])";
const DAYPART_RE = "(sáng|trưa|chiều|tối|đêm|SÁNG|TRƯA|CHIỀU|TỐI|ĐÊM|Sáng|Trưa|Chiều|Tối|Đêm)(?![\\p{L}])";

/** AM/PM giữ đúng kiểu của mẫu: "PM", "pm", "P.M.", "SA"/"CH" (sáng/chiều) */
function apToken(ap) {
  const style = /^(SA|CH)$/.test(ap) ? "vi" : ap.includes(".") ? `${caseStyle(ap)}:dot` : caseStyle(ap);
  return `{ap:${style}}`;
}
/** Giờ 24h từ giờ 12h + AM/PM hoặc buổi ("12 giờ trưa" = 12, "1 giờ trưa" = 13, "5 giờ chiều" = 17) */
function hour24(h, part) {
  const n = Number(h) % 12;
  if (/^(p|ch|tối)/i.test(part)) return n + 12;
  if (/^trưa/i.test(part)) return Number(h) === 12 ? 12 : n < 3 ? n + 12 : n;
  if (/^đêm/i.test(part)) return n >= 6 ? n + 12 : n;
  return n;
}

/**
 * Thay ngày/giờ/thứ dương lịch trong một chuỗi bằng token. Trả về { t, found: { y, m, d, time } } hoặc null nếu không có gì.
 * Đoạn âm lịch đã được thay thành token trước đó (tokenizeLunar) nên không bị đụng tới.
 */
function tokenizeDateTime(text) {
  let t = text;
  const found = {};
  const take = (y, m, d) => {
    if (y) found.y = Number(y);
    if (m) found.m = Number(m);
    if (d) found.d = Number(d);
  };
  const dm = (d, m) => (padBoth(d, m) ? ["{dd}", "{MM}"] : ["{d}", "{M}"]);
  // 14-TH09-2027 (TH = tháng)
  t = t.replace(/(?<!\d)(\d{1,2})(\s*[-./]\s*)(TH|Th)(\d{2})(\s*[-./]\s*)(\d{4})(?!\d)/gu, (all, d, s1, th, m, s2, y) => {
    if (!validDate(+y, +m, +d)) return all;
    take(y, m, d);
    return `${dm(d, m)[0]}${s1}${th}{MM}${s2}{yyyy}`;
  });
  // 13.09.2027 · 13/09/2027 · 13 - 09 - 2027
  t = t.replace(/(?<!\d)(\d{1,2})(\s*[./-]\s*)(\d{1,2})(\s*[./-]\s*)(\d{4})(?!\d)/g, (all, d, s1, m, s2, y) => {
    if (!validDate(+y, +m, +d)) return all;
    take(y, m, d);
    const [dt, mt] = dm(d, m);
    return `${dt}${s1}${mt}${s2}{yyyy}`;
  });
  // 2027.09.13
  t = t.replace(/(?<!\d)(\d{4})(\s*[./-]\s*)(\d{1,2})(\s*[./-]\s*)(\d{1,2})(?!\d)/g, (all, y, s1, m, s2, d) => {
    if (!validDate(+y, +m, +d)) return all;
    take(y, m, d);
    const [dt, mt] = dm(d, m);
    return `{yyyy}${s1}${mt}${s2}${dt}`;
  });
  // 12.2026 · 5/2028 (tháng.năm) – chỉ khi cả chuỗi chỉ có thế
  t = t.replace(/^(\d{1,2})(\s*[./]\s*)(\d{4})$/g, (all, m, s1, y) => {
    if (!validDate(+y, +m, 1)) return all;
    take(y, m, 0);
    return `${zero(m) ? "{MM}" : "{M}"}${s1}{yyyy}`;
  });
  // TH09 (TH = tháng)
  t = t.replace(/(?<![\p{L}])(TH|Th)(\d{2})(?!\d)/gu, (all, th, m) => {
    if (+m < 1 || +m > 12) return all;
    take(0, m, 0);
    return `${th}{MM}`;
  });
  // 13.09 (ngày.tháng, không năm) – chỉ khi cả chuỗi chỉ có thế; "05/20" (tháng/ngày kiểu Mỹ) khi ngày.tháng không hợp lệ
  t = t.replace(/^(\d{1,2})(\s*[./]\s*)(\d{1,2})$/g, (all, d, s1, m) => {
    if (validDate(0, +m, +d)) {
      take(0, m, d);
      const [dt, mt] = dm(d, m);
      return `${dt}${s1}${mt}`;
    }
    if (!validDate(0, +d, +m)) return all;
    take(0, d, m);
    const [dt, mt] = dm(m, d);
    return `${mt}${s1}${dt}`;
  });
  // (ngày) 20 tháng 5 (năm) 2026
  t = t.replace(/(?<!\d)(\d{1,2})(\s+tháng\s+)(\d{1,2})(?:(\s*,?\s*(?:năm\s+)?)(\d{4}))?(?!\d)/giu, (all, d, s1, m, s2, y) => {
    if (!validDate(y ? +y : 0, +m, +d)) return all;
    take(y, m, d);
    const [dt, mt] = dm(d, m);
    return `${dt}${s1}${mt}${y ? `${s2}{yyyy}` : ""}`;
  });
  // tháng 12 · Tháng 9 · THÁNG 12
  t = t.replace(/(tháng\s+)(\d{1,2})(?!\d)/giu, (all, s, m) => {
    if (+m < 1 || +m > 12) return all;
    take(0, m, 0);
    return `${s}${zero(m) ? "{MM}" : "{M}"}`;
  });
  // năm 2026
  t = t.replace(/(năm\s+)(\d{4})(?!\d)/giu, (all, s, y) => {
    if (!validDate(+y, 1, 1)) return all;
    take(y, 0, 0);
    return `${s}{yyyy}`;
  });
  // 2027 SEPTEMBER 14 · 2025 / Dec (năm đứng trước tên tháng)
  t = t.replace(new RegExp(`(?<!\\d)(\\d{4})(\\s+|\\s*[/.\\-]\\s*)(?=${MON_WORD}(?![\\p{L}]))`, "giu"), (all, y, s) => {
    if (!validDate(+y, 1, 1)) return all;
    take(y, 0, 0);
    return `{yyyy}${s}`;
  });
  // 13 SEP 2027 · 29 Oct · 13th September, 2027 · 29 th. NOV
  t = t.replace(new RegExp(`(?<!\\d)(\\d{1,2})(\\s*)(st|nd|rd|th)?(\\.?)(\\s+)(${MON_WORD})(?![\\p{L}])(?:(,?\\s+)(\\d{4}))?(?!\\d)`, "giu"), (all, d, s0, ord, dot, s1, mon, s2, y) => {
    const me = monthEnToken(mon);
    if (!me || !validDate(y ? +y : 0, me.m, +d)) return all;
    take(y, me.m, d);
    return `${zero(d) ? "{dd}" : "{d}"}${ord ? `${s0}{ord:${caseStyle(ord)}}${dot}` : `${s0}${dot}`}${s1}${me.tok}${y ? `${s2}{yyyy}` : ""}`;
  });
  // September 13, 2027 · Sep 13 · SEPTEMBER 13TH
  t = t.replace(new RegExp(`(?<![\\p{L}])(${MON_WORD})(\\s+)(\\d{1,2})(st|nd|rd|th|ST|ND|RD|TH)?(?![\\p{L}])(?:(,?\\s+)(\\d{4}))?(?!\\d)`, "giu"), (all, mon, s1, d, ord, s2, y) => {
    const me = monthEnToken(mon);
    if (!me || !validDate(y ? +y : 0, me.m, +d)) return all;
    take(y, me.m, d);
    return `${me.tok}${s1}${zero(d) ? "{dd}" : "{d}"}${ord ? `{ord:${caseStyle(ord)}}` : ""}${y ? `${s2}{yyyy}` : ""}`;
  });
  // September 2027 (tháng + năm, không có ngày)
  t = t.replace(new RegExp(`(?<![\\p{L}])(${MON_WORD})(,?\\s+)(\\d{4})(?!\\d)`, "giu"), (all, mon, s, y) => {
    const me = monthEnToken(mon);
    if (!me || !validDate(+y, me.m, 1)) return all;
    take(y, me.m, 0);
    return `${me.tok}${s}{yyyy}`;
  });
  // {yyyy} / Dec (tên tháng sau năm, không có ngày)
  t = t.replace(new RegExp(`(\\{yyyy\\}(?:\\s+|\\s*[/.\\-]\\s*))(${MON_WORD})(?![\\p{L}])(?!\\s*\\d)`, "giu"), (all, pre, mon) => {
    const me = monthEnToken(mon);
    if (!me) return all;
    take(0, me.m, 0);
    return `${pre}${me.tok}`;
  });
  // Giờ có AM/PM đứng trước: "AM 9:30"
  t = t.replace(new RegExp(`(?<![\\d{\\p{L}])(A\\.M\\.|P\\.M\\.|AM|PM|SA|CH)(\\s*)(\\d{1,2})(\\s*:\\s*)(\\d{2})(?!\\d)`, "gu"), (all, ap, s0, h, s1, mm) => {
    if (+h > 12 || +mm > 59) return all;
    found.time = `${pad2(hour24(h, ap))}:${mm}`;
    return `${apToken(ap)}${s0}${h.length === 2 ? "{hh}" : "{h}"}${s1}{mm}`;
  });
  // Giờ: 13:30 · 16h30 · 06 : 30 PM · 17:30A.M. · 16 giờ 30 · 04:00 chiều
  t = t.replace(new RegExp(`(?<![\\d{])(\\d{1,2})(\\s*(?::|h|H|giờ|GIỜ|Giờ|g)\\s*)(\\d{2})(?!\\d)(?:(\\s*)${AP_RE}|(\\s+)${DAYPART_RE})?`, "gu"), (all, h, s1, mm, s2, ap, s3, dp) => {
    if (+mm > 59 || +h > 23 || (ap && (+h > 12 || +h === 0))) return all;
    // Khoảng giờ "17:30 - 21:00": chỉ giờ bắt đầu theo sự kiện, giờ kết thúc giữ nguyên
    if (found.time) return all;
    const hh = h.length === 2 ? "{hh}" : "{h}";
    if (ap) {
      found.time = `${pad2(hour24(h, ap))}:${mm}`;
      return `${hh}${s1}{mm}${s2}${apToken(ap)}`;
    }
    if (dp && (+h > 12 || +h === 0)) {
      // "18:00 tối" (giờ 24h kèm buổi)
      found.time = `${pad2(h)}:${mm}`;
      return `${h.length === 2 ? "{HH}" : "{H}"}${s1}{mm}${s3}{dp:${caseStyle(dp)}}`;
    }
    if (dp) {
      found.time = `${pad2(hour24(h, dp))}:${mm}`;
      return `${hh}${s1}{mm}${s3}{dp:${caseStyle(dp)}}`;
    }
    found.time = `${pad2(h)}:${mm}`;
    return `${h.length === 2 ? "{HH}" : "{H}"}${s1}{mm}`;
  });
  // "16 giờ" không có phút – chỉ trong chuỗi ngắn hoặc chuỗi đã có ngày ("trò chuyện 2 giờ liền" trong đoạn văn thì không)
  if (t !== text || text.length <= 40) {
    t = t.replace(new RegExp(`(?<![\\d{])(\\d{1,2})(\\s*)(giờ|GIỜ|Giờ)(?!\\s*\\d)(?:(\\s+)${DAYPART_RE})?`, "gu"), (all, h, s, g, s2, dp) => {
      if (+h > 23) return all;
      // "5 giờ chiều" → giờ 12h + buổi theo giờ sự kiện
      if (dp && +h >= 1 && +h <= 12) {
        found.time ||= `${pad2(hour24(h, dp))}:00`;
        return `${h.length === 2 ? "{hh}" : "{h}"}${s}${g}${s2}{dp:${caseStyle(dp)}}`;
      }
      found.time ||= `${pad2(h)}:00`;
      if (dp) return `${h.length === 2 ? "{HH}" : "{H}"}${s}${g}${s2}{dp:${caseStyle(dp)}}`;
      return `${h.length === 2 ? "{HH}" : "{H}"}${s}${g}`;
    });
  }
  // Trong chuỗi đã có tháng: ngày kèm hậu tố thứ tự ("tháng 9 17th"), năm 4 số còn lại ("Tháng 12 · 2027")
  if (/\{(M|MM|mon:[^}]+)\}/.test(t)) {
    t = t.replace(/(?<![\d{])(\d{1,2})(st|nd|rd|th)(?![\p{L}])/giu, (all, d, ord) => {
      if (!validDate(0, 1, +d)) return all;
      take(0, 0, d);
      return `${zero(d) ? "{dd}" : "{d}"}{ord:${caseStyle(ord)}}`;
    });
    t = t.replace(/(?<![\d{])(\d{4})(?!\d)/g, (all, y) => {
      if (!validDate(+y, 1, 1)) return all;
      take(y, 0, 0);
      return "{yyyy}";
    });
  }
  // Thứ trong câu ("16h30 - Thứ Bảy", "Thứ 6, 17 tháng 9") – chỉ khi chuỗi ngắn hoặc đã có ngày/giờ ("lần thứ hai" trong đoạn văn thì không)
  if (t !== text || text.length <= 30) {
    t = t.replace(new RegExp(`(?<![\\p{L}])${WD_WORD}(?![\\p{L}])`, "giu"), (all) => weekdayToken(all) ?? all);
  }
  // Thứ viết tắt tiếng Anh ("13 SEP 2027 MON 11:30AM") – chỉ khi chuỗi đã có ngày (không đụng token đã thay: "{mon:…}")
  // "Mùa thu", tên "Thu" không phải thứ: chỉ nhận chữ in hoa, hoặc khi chuỗi có tên tháng tiếng Anh
  if (t !== text) {
    t = t.replace(/(?<![\p{L}{:])(mon|tue|wed|thu|fri|sat|sun)(?![\p{L}:}])/giu, (all) =>
      all === all.toUpperCase() || /\{mon:/.test(t) ? (weekdayToken(all) ?? all) : all,
    );
  }
  return t === text ? null : { t, found };
}

// ---------- Âm lịch ----------

const CANCHI = `(?:${CAN})\\s+(?:${CHI})`;
const LUNAR_HINT_RE = /(tức|nhằm|âm lịch|(?<![\p{L}])ÂL(?![\p{L}]))/iu;

/**
 * Chỉ thay ĐOẠN âm lịch: "(Tức ngày 11 tháng 11 năm Bính Ngọ)", "nhằm mùng 1 tháng 11", "22 tháng 4 âm lịch", "11/11 âm lịch",
 * can-chi ("năm Ất tỵ"). Ngày dương lịch trong cùng chuỗi để tokenizeDateTime xử lý.
 */
function tokenizeLunar(text) {
  let t = text;
  const found = {};
  const day = (d) => {
    found.ld = Number(d);
    return zero(d) ? "{ldd}" : "{ld}";
  };
  const month = (m) => {
    found.lm = Number(m);
    return zero(m) ? "{lMM}" : "{lM}";
  };
  const canchi = (s) => s.replace(new RegExp(CANCHI, "iu"), "{lyear}");
  const year = (y) => {
    found.ly = Number(y);
    return "{lyyyy}";
  };
  // tức/nhằm (là) (ngày|mùng|mồng) N tháng M (năm Can Chi | năm 2026) · tức ngày 11/11(/2026)
  t = t.replace(
    new RegExp(`((?:tức|nhằm)\\s+(?:là\\s+)?(?:(?:ngày|mùng|mồng)\\s*)?)(\\d{1,2})(\\s+tháng\\s+)(\\d{1,2})(?:((?:\\s*,?\\s*(?:năm\\s+)?)${CANCHI})|(\\s*,?\\s*năm\\s+)(\\d{4})(?!\\d))?`, "giu"),
    (all, pre, d, s1, m, cc, s2, y) => `${pre}${day(d)}${s1}${month(m)}${cc ? canchi(cc) : ""}${y ? `${s2}${year(y)}` : ""}`,
  );
  t = t.replace(
    /((?:tức|nhằm)\s+(?:là\s+)?(?:(?:ngày|mùng|mồng)\s*)?)(\d{1,2})(\s*[./-]\s*)(\d{1,2})(?:(\s*[./-]\s*)(\d{4}))?(?!\d)/giu,
    (all, pre, d, s1, m, s2, y) => `${pre}${day(d)}${s1}${month(m)}${y ? `${s2}${year(y)}` : ""}`,
  );
  // (ngày|mùng) N tháng M năm Can Chi – năm can chi cho biết là ngày âm
  t = t.replace(
    new RegExp(`((?:(?:ngày|mùng|mồng)\\s+)?)(\\d{1,2})(\\s+tháng\\s+)(\\d{1,2})(\\s*,?\\s*(?:năm\\s+)?)(${CANCHI})`, "giu"),
    (all, pre, d, s1, m, s2) => `${pre}${day(d)}${s1}${month(m)}${s2}{lyear}`,
  );
  // (ngày|mùng) N tháng M âm lịch / ÂL
  t = t.replace(
    /((?:(?:ngày|mùng|mồng)\s+)?)(\d{1,2})(\s+tháng\s+)(\d{1,2})(\s*\(?\s*âm lịch\s*\)?|\s+ÂL(?![\p{L}]))/giu,
    (all, pre, d, s1, m, tail) => `${pre}${day(d)}${s1}${month(m)}${tail}`,
  );
  // 11/11 âm lịch · 11.11 ÂL · 11/11 Bính Ngọ
  t = t.replace(
    new RegExp(`(?<![\\d{])(\\d{1,2})(\\s*[./]\\s*)(\\d{1,2})(?![\\d./])(\\s*\\(?\\s*âm lịch\\s*\\)?|\\s*ÂL(?![\\p{L}])|\\s+(?:năm\\s+)?${CANCHI})`, "giu"),
    (all, d, s1, m, tail) => `${day(d)}${s1}${month(m)}${canchi(tail)}`,
  );
  // Âm lịch: 22/04 · ÂL 22.04
  t = t.replace(/((?:âm lịch|(?<![\p{L}])ÂL)\s*:?\s*(?:ngày\s+)?)(\d{1,2})(\s*[./]\s*)(\d{1,2})(?![\d./])/giu, (all, pre, d, s1, m) => `${pre}${day(d)}${s1}${month(m)}`);
  // tức/nhằm mùng N (không có tháng)
  t = t.replace(/((?:tức|nhằm)\s+(?:là\s+)?(?:mùng|mồng)\s*)(\d{1,2})(?!\d)/giu, (all, pre, d) => `${pre}${day(d)}`);
  // Can chi còn lại (năm Ất Tỵ / năm ất tỵ) – chỉ trong chuỗi có dấu hiệu âm lịch hoặc chỉ gồm can chi
  if (t !== text || LUNAR_HINT_RE.test(text) || new RegExp(`^\\(?\\s*(?:năm\\s+)?${CANCHI}\\s*\\)?$`, "iu").test(text)) {
    t = t.replace(new RegExp(CANCHI, "giu"), "{lyear}");
  }
  return t === text ? null : { t, found };
}

// ---------- Địa chỉ, nơi tổ chức ----------

// Phần của địa chỉ: bắt đầu bằng số nhà / cấp hành chính, hoặc chính là tên tỉnh/thành ("Hà Nội", "TP. Hồ Chí Minh", "HN")
const ADMIN_PART_RE =
  /^(số\s*\d|\d+[\p{L}]?(\/\d+)*\s+\p{L}|(đường|phố|phường|quận|huyện|xã|thị trấn|thành phố|tỉnh|ngõ|ngách|hẻm|kiệt|thôn|xóm|ấp|quốc lộ|khu phố|tòa|toà|sảnh)(?![\p{L}])|p\.|q\.|kp\.|(tp|ql)(\.|(?![\p{L}]))|km\s*\d|tổ\s+\d)/iu;
const CITY_PART_RE = new RegExp(`^((tp\\.?|tỉnh|thành phố)\\s*)?(${PROVINCES}|hn|hcm|tp\\.?\\s*hcm|tphcm|sg)$`, "iu");
/** Nhãn đứng trước địa chỉ trong cùng slot – giữ lại khi thay bằng địa chỉ của sự kiện */
const ADDRESS_LABEL_RE = /^((?:địa chỉ|address|đ\/c|đc)\s*:\s*)/iu;
const addressParts = (s) =>
  norm(s)
    .replace(ADDRESS_LABEL_RE, "")
    .replace(/^\((.*)\)$/, "$1")
    .split(/\s*,\s*|\s+[-–]\s+|\s*\|\s*/)
    .map((p) => p.replace(/[,\-–]+$/, "").trim())
    .filter(Boolean);
/**
 * Địa chỉ: có số nhà ở đầu ("125 Đường…", "8/7 Trần Quang Diệu", "Số 1 Lương Yên"), hoặc ≥ 2 phần ngăn bởi "," / " - "
 * trong đó có phần hành chính/tỉnh thành và phần nào cũng ngắn – câu thơ "…cho những bông hoa ven đường," thì không.
 */
const looksLikeAddress = (s) => {
  const t = norm(s);
  // Số dài (số tài khoản, điện thoại) không có trong địa chỉ
  if (t.length < 6 || t.length > 120 || /[.!?…]$/.test(t.replace(/\)$/, "")) || /[“”"«»]/.test(t) || /\d{6,}/.test(t)) return false;
  const parts = addressParts(t);
  if (!parts.length || parts.some((p) => p.split(" ").length > 7)) return false;
  if (/^(số\s*)?\d+[\p{L}]?(\/\d+)*\s+\p{L}/iu.test(parts[0]) && parts[0].split(" ").length >= 2) return true;
  return parts.length >= 2 && parts.some((p) => ADMIN_PART_RE.test(p) || CITY_PART_RE.test(p));
};
/** Dòng tiếp theo của một địa chỉ bị ngắt dòng ("P. Bến Thành, TP HCM") */
const looksLikeAddressTail = (s) => {
  const t = norm(s);
  if (t.length < 2 || t.length > 80 || /[.!?…“”"]$/.test(t)) return false;
  const parts = addressParts(t);
  return looksLikeAddress(t) || (parts.length > 0 && parts.every((p) => p.split(" ").length <= 5) && parts.some((p) => ADMIN_PART_RE.test(p) || CITY_PART_RE.test(p)));
};
const VENUE_RE = /^(tại\s+)?(nhà hàng|trung tâm|khách sạn|tư gia|tư dinh|hội trường|sảnh|white palace|gem center|riverside)(?![\p{L}])/iu;

// ---------- Khối sự kiện ----------

/** Tiêu đề một khối sự kiện ("Lễ Vu Quy", "LỄ THÀNH HÔN ĐƯỢC CỬ HÀNH", "thông tin tiệc cưới", "Tiệc Mời Cưới Nhà Gái"…) */
const EVENT_HEADING_RE =
  /(?<![\p{L}])(lễ\s+(vu\s+quy|thành\s+hôn|tân\s+hôn|cưới|báo\s+hỷ|ăn\s+hỏi|dạm\s+ngõ|rước\s+dâu|nạp\s+tài|hằng\s+thuận)|hôn\s+lễ|tiệc\s+(cưới|mừng|chung\s+vui|báo\s+hỷ|mời\s+cưới)|bữa\s+tiệc|wedding\s+(ceremony|reception|party)|(?<![\p{L}])(ceremony|reception)(?![\p{L}]))/iu;
const isEventHeading = (s) => {
  const t = norm(s);
  return t.length <= 48 && EVENT_HEADING_RE.test(t) && !/(báo\s+tin|trân\s+trọng|kính\s+mời|chung\s+vui\s+cùng)/iu.test(t);
};

// ---------- Suy ra liên kết cho cả thiệp ----------

/**
 * @param {{ id: string, sample: string, excluded: boolean }[]} list  slot trong thiệp theo thứ tự xuất hiện
 * @returns {{ bindings: Record<string, {t: string, e?: number, u?: boolean, k?: string}>, summary: Record<string, number>, couple: object|null }}
 */
export function inferBindings(list) {
  const bindings = {};
  const kind = {};
  const found = {};
  const usable = list.filter((s) => !s.excluded && norm(s.sample));
  const sampleOf = new Map(usable.map((s) => [s.id, tidy(s.sample)]));
  const set = (slot, t, k, extra = {}) => {
    bindings[slot] = { t, ...(isUpper(sampleOf.get(slot) ?? "") ? { u: true } : {}), ...extra };
    kind[slot] = k;
  };
  const unset = (slot) => {
    delete bindings[slot];
    delete kind[slot];
    delete found[slot];
  };

  // 1. Tên cô dâu chú rể
  const couple = findCouple(usable);
  if (couple) {
    const variants = [...couple.groom.map((v) => [v, "{groom}"]), ...couple.bride.map((v) => [v, "{bride}"])].sort((a, b) => b[0].length - a[0].length);
    for (const s of usable) {
      const sample = sampleOf.get(s.id);
      let t = sample;
      for (const [variant, tok] of variants) t = t.replace(new RegExp(`(?<![\\p{L}])${escapeRe(variant)}(?![\\p{L}])`, "giu"), tok);
      if (t === sample) continue;
      // "{groom} & hồng thư" (mẫu viết sai một bên) → bên còn lại là người kia; "Chú rể - {groom}" là nhãn, giữ nguyên
      const pair = t.match(/^(.+?)(\s*(?:&|và|-|–|♥|❤)\s*)(.+)$/su);
      if (pair) {
        const [, a, sep, b] = pair;
        if (a === "{groom}" && b !== "{bride}" && looksLikePersonAnyCase(b)) t = `{groom}${sep}{bride}`;
        else if (b === "{bride}" && a !== "{groom}" && looksLikePersonAnyCase(a)) t = `{groom}${sep}{bride}`;
        else if (a === "{bride}" && b !== "{groom}" && looksLikePersonAnyCase(b)) t = `{bride}${sep}{groom}`;
        else if (b === "{groom}" && a !== "{bride}" && looksLikePersonAnyCase(a)) t = `{bride}${sep}{groom}`;
      }
      set(s.id, t, "name");
    }
  }
  const surnames = {
    groom: couple ? couple.groom.find((v) => v.split(" ").length >= 3)?.split(" ")[0] : undefined,
    bride: couple ? couple.bride.find((v) => v.split(" ").length >= 3)?.split(" ")[0] : undefined,
  };

  // 2. Cha mẹ: nhãn "Ông Bà" + 2 tên, hoặc "Ông X" + "Bà Y" (giữ nguyên phần "Ông"/"Bà"/"Mẹ :" của mẫu)
  const blocks = [];
  for (let i = 0; i < usable.length; i++) {
    const s = usable[i];
    if (kind[s.id]) continue;
    const t = norm(s.sample);
    if (PARENT_LABEL_RE.test(t) && looksLikePerson(usable[i + 1]?.sample) && looksLikePerson(usable[i + 2]?.sample)) {
      blocks.push({ start: i, end: i + 2, father: { slot: usable[i + 1], prefix: "" }, mother: { slot: usable[i + 2], prefix: "" } });
      i += 2;
      continue;
    }
    const m = PARENT_PREFIX_RE.exec(t);
    if (!m) continue;
    const role = FATHER_PREFIX.test(m[2] ?? m[3]) ? "father" : "mother";
    for (const j of [i + 1, i + 2]) {
      const n = usable[j] && !kind[usable[j].id] ? PARENT_PREFIX_RE.exec(norm(usable[j].sample)) : null;
      if (!n) continue;
      const other = FATHER_PREFIX.test(n[2] ?? n[3]) ? "father" : "mother";
      if (other === role) break;
      const prefixOf = (slot, match) => sampleOf.get(slot.id).slice(0, match[1].length);
      const a = { slot: s, prefix: prefixOf(s, m) };
      const b = { slot: usable[j], prefix: prefixOf(usable[j], n) };
      blocks.push(role === "father" ? { start: i, end: j, father: a, mother: b } : { start: i, end: j, father: b, mother: a });
      i = j;
      break;
    }
  }
  // Bên nhà trai/nhà gái: họ của cha trùng họ cô dâu/chú rể (tên mẫu đầy đủ) → nhãn "Nhà trai"/"Nhà gái" trước khối → thứ tự.
  // Hai cột cạnh nhau (hàng nhãn rồi hàng tên): hai nhãn liền trước khối đầu, không nhãn nào giữa hai khối → nhãn thứ nhất cho khối đầu.
  const usedBlocks = blocks.slice(0, 2);
  const sideLabel = (t) => (t.length > 30 ? null : /(nhà|đằng|họ)\s+trai|groom/.test(t) ? "groom" : /(nhà|đằng|họ)\s+gái|bride/.test(t) ? "bride" : null);
  const labelsIn = (from, to) => {
    const out = [];
    for (let j = Math.max(0, from); j < to; j++) {
      const side = sideLabel(low(usable[j].sample));
      if (side) out.push(side);
    }
    return out;
  };
  for (const b of usedBlocks) {
    const surname = low(b.father.slot.sample).replace(/^(ông|bố|cha|ba)\s*[:.]?\s*/i, "").split(" ")[0];
    b.side = surname && surname === surnames.groom ? "groom" : surname && surname === surnames.bride ? "bride" : null;
  }
  if (usedBlocks.some((b) => !b.side)) {
    const [a, b] = usedBlocks;
    const before = labelsIn(a.start - 6, a.start);
    const between = b ? labelsIn(a.end + 1, b.start) : [];
    if (b && !between.length && before.length >= 2) {
      a.side ??= before.at(-2);
      b.side ??= before.at(-1);
    } else {
      a.side ??= before.at(-1) ?? null;
      if (b) b.side ??= between.at(-1) ?? null;
    }
  }
  if (usedBlocks.length === 2) {
    const [a, b] = usedBlocks;
    if (!a.side && !b.side) [a.side, b.side] = ["groom", "bride"];
    else if (!a.side) a.side = b.side === "groom" ? "bride" : "groom";
    else if (!b.side || b.side === a.side) b.side = a.side === "groom" ? "bride" : "groom";
  } else if (usedBlocks.length === 1) usedBlocks[0].side ??= "groom";
  const familyAddr = new Set();
  for (const b of usedBlocks) {
    set(b.father.slot.id, `${b.father.prefix}{${b.side}Father}`, "family");
    set(b.mother.slot.id, `${b.mother.prefix}{${b.side}Mother}`, "family");
    // Địa chỉ nhà ngay sau khối (cả khi hai khối đứng liền nhau rồi mới tới hai địa chỉ; "TP Hải Phòng" một phần cũng được)
    for (let j = b.end + 1; j < Math.min(usable.length, b.end + 6); j++) {
      const s = usable[j];
      if (!kind[s.id] && !familyAddr.has(s.id) && (looksLikeAddress(s.sample) || looksLikeAddressTail(s.sample))) {
        familyAddr.add(s.id);
        set(s.id, `{${b.side}Address}`, "family");
        break;
      }
    }
  }

  // 3. Âm lịch (chỉ đoạn âm lịch; phần dương lịch cùng chuỗi tokenize ở bước 4)
  for (const s of usable) {
    if (kind[s.id] === "family") continue;
    const r = tokenizeLunar(bindings[s.id]?.t ?? sampleOf.get(s.id));
    if (!r) continue;
    set(s.id, r.t, kind[s.id] ?? "lunar");
    found[s.id] = { ...found[s.id], ...r.found };
  }

  // 4a. Lịch trình trong ngày ("10:00 Đón khách", "10:30 Làm lễ"…) và mốc giờ lời chúc: ≥ 3 ô giờ sát nhau → không phải giờ sự kiện
  //     Ô "08:00 : Lễ Rước Dâu" cũng tính; ô "16:30 - Thứ Bảy" (giờ + thứ) là giờ sự kiện, không tính.
  const AGENDA_RE = /^(\d{1,2})\s*[:hH]\s*(\d{2})(\s*(am|pm|a\.m\.|p\.m\.))?(\s*[:\-–|.]?\s*(\p{L}[^\d]*))?$/iu;
  const isAgendaSlot = (s) => {
    const m = AGENDA_RE.exec(norm(s.sample));
    return Boolean(m) && !(m[6] && weekdayToken(m[6].trim()));
  };
  const agenda = new Set();
  const times = usable.map((s, i) => (isAgendaSlot(s) ? i : -1)).filter((i) => i >= 0);
  for (let a = 0; a < times.length; ) {
    let b = a;
    while (b + 1 < times.length && times[b + 1] - times[b] <= 2) b++;
    const run = times.slice(a, b + 1);
    if (run.length >= 3 && new Set(run.map((i) => norm(usable[i].sample))).size >= 3) run.forEach((i) => agenda.add(usable[i].id));
    a = b + 1;
  }
  // 4b. Dải nhãn thứ liền nhau (Mon Tue Wed…, T2 T3 T4…, cách ≤ 1 slot): ≥ 3 nhãn khác nhau → tiêu đề lịch, không phải
  //     thứ của sự kiện ("Thứ tư" của khối sự kiện ngay trước tiêu đề lịch vẫn là thứ sự kiện)
  const strip = new Set();
  // Nhãn cột lịch có thể chỉ là "Hai | Ba | Tư | Năm | Sáu | Bảy | CN"
  const WD_BARE = /^(hai|ba|tư|năm|sáu|bảy|chủ nhật|cn)$/i;
  const wdIdx = usable.map((s, i) => (weekdayToken(norm(s.sample)) || WD_BARE.test(norm(s.sample)) ? i : -1)).filter((i) => i >= 0);
  for (let a = 0; a < wdIdx.length; ) {
    let b = a;
    while (b + 1 < wdIdx.length && wdIdx[b + 1] - wdIdx[b] <= 2) b++;
    const run = wdIdx.slice(a, b + 1);
    if (new Set(run.map((i) => low(usable[i].sample))).size >= 3) run.forEach((i) => strip.add(usable[i].id));
    a = b + 1;
  }

  // 4c. "Còn 331 ngày nữa" / "328 DAYS LEFT" / "IN | 329 | DAYS’ | TIME" → số ngày còn lại tới sự kiện
  usable.forEach((s, i) => {
    if (kind[s.id] || agenda.has(s.id)) return;
    const t = sampleOf.get(s.id);
    const inline = t.replace(/((?:còn)\s+)(\d{1,4})(\s+ngày)/giu, "$1{daysLeft}$3").replace(/(?<!\d)(\d{1,4})(\s+days?['’]?\s+(?:left|to go|time))/giu, "{daysLeft}$2");
    if (inline !== t) return set(s.id, inline, "date");
    if (/^\d{1,4}$/.test(norm(t)) && (/(còn)$/i.test(norm(usable[i - 1]?.sample)) || /^(ngày nữa|days?['’]?(\s+(left|to go|time))?)$/i.test(norm(usable[i + 1]?.sample)))) {
      set(s.id, "{daysLeft}", "date");
    }
  });

  // 4d. Dương lịch + giờ (một slot có thể đã có tên/âm lịch → token hoá tiếp trên kết quả)
  const beforeDate = {};
  for (const s of usable) {
    if (kind[s.id] === "family" || agenda.has(s.id) || strip.has(s.id)) continue;
    const r = tokenizeDateTime(bindings[s.id]?.t ?? sampleOf.get(s.id));
    if (!r) continue;
    beforeDate[s.id] = bindings[s.id] ? { binding: bindings[s.id], kind: kind[s.id] } : null;
    set(s.id, r.t, kind[s.id] === "name" ? "name" : kind[s.id] === "lunar" ? "lunar" : "date");
    found[s.id] = { ...found[s.id], ...r.found };
  }

  // Mốc chuyện tình / lời chúc mẫu: ≥ 3 ngày đầy đủ khác nhau liền nhau (cách ≤ 12 slot). Ngày cũ hơn năm muộn nhất của thiệp
  // > 5 năm (ngày sinh "05.12.1999") không tính vào chuỗi – bị bỏ ở bước dưới vì trước năm sự kiện
  const isFull = (id) => Boolean(found[id]?.y && found[id]?.m && found[id]?.d);
  const newest = Math.max(0, ...Object.values(found).map((f) => f.y ?? 0));
  const fullAt = usable.map((s, i) => (s.id in beforeDate && isFull(s.id) && found[s.id].y >= newest - 5 ? i : -1)).filter((i) => i >= 0);
  const dateKey = (i) => `${found[usable[i].id].y}-${found[usable[i].id].m}-${found[usable[i].id].d}`;
  const timeline = new Set();
  for (let a = 0; a < fullAt.length; ) {
    let b = a;
    while (b + 1 < fullAt.length && fullAt[b + 1] - fullAt[b] <= 12) b++;
    const run = fullAt.slice(a, b + 1);
    if (new Set(run.map(dateKey)).size >= 3) run.forEach((i) => timeline.add(usable[i].id));
    a = b + 1;
  }
  // Năm của thiệp: năm được nhắc nhiều nhất (ngày đầy đủ và năm đứng riêng như "Năm 2026"; bằng nhau → năm sau), không tính
  // mốc chuyện tình/lời chúc và ngày cũ hơn năm muộn nhất > 5 năm (ngày sinh "05.12.1999")
  const yearOf = (ids) => {
    const count = new Map();
    for (const id of ids) count.set(found[id].y, (count.get(found[id].y) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0];
  };
  const latest = Math.max(0, ...Object.keys(found).filter((id) => found[id].y && !timeline.has(id)).map((id) => found[id].y));
  const yearIds = Object.keys(found).filter((id) => found[id].y);
  const refYear = yearOf(yearIds.filter((id) => !timeline.has(id) && found[id].y >= latest - 5)) ?? yearOf(yearIds) ?? 0;
  // Trả slot về như trước khi token hoá ngày: mốc chuyện tình, lời chúc, ngày sinh và mọi ngày trước năm sự kiện.
  // Giữ tháng/năm không có ngày trùng tháng sự kiện, lệch 1 năm ("Save the date · 2025 / Dec" khi sự kiện 12/2026 – mẫu gõ nhầm)
  const eventMonths = new Set(
    Object.keys(found)
      .filter((id) => found[id].m && (!found[id].y || found[id].y === refYear) && !timeline.has(id))
      .map((id) => found[id].m),
  );
  for (const s of usable) {
    const f = found[s.id];
    if (!(s.id in beforeDate) || !(timeline.has(s.id) || (refYear && f?.y && f.y < refYear))) continue;
    if (!timeline.has(s.id) && !f.d && f.m && eventMonths.has(f.m) && refYear - f.y <= 1) continue;
    const prev = beforeDate[s.id];
    unset(s.id);
    if (prev) {
      bindings[s.id] = prev.binding;
      kind[s.id] = prev.kind;
    }
  }
  // Ngày/tháng đã biết của sự kiện (để nhận vai trò của số đứng riêng)
  const days = new Set();
  const months = new Set();
  for (const f of Object.values(found)) {
    if (f.y && f.y !== refYear) continue;
    if (f.d) days.add(f.d);
    if (f.m) months.add(f.m);
  }

  // 5. Số/năm/thứ/tháng đứng riêng một slot cạnh nhóm ngày ("Chủ nhật" | "29" | "tháng 12" | "năm 2026", "Ngày | 17 | tháng | 09")
  const isDate = (s) => s && kind[s.id] === "date";
  const labelBefore = (i) => low(usable[i - 1]?.sample ?? "");
  for (let pass = 0; pass < 2; pass++) {
    usable.forEach((s, i) => {
      if (kind[s.id] || agenda.has(s.id) || strip.has(s.id)) return;
      const t = norm(s.sample);
      const near = [usable[i - 1], usable[i + 1], usable[i - 2], usable[i + 2]].some(isDate) || /^(ngày|tháng|năm|day|month|year):?$/.test(labelBefore(i));
      const wd = weekdayToken(t);
      const me = monthEnToken(t);
      if (wd) {
        if (near || !/^(cn|t[2-7])$/i.test(t)) set(s.id, wd, "date");
      } else if (me && near) {
        set(s.id, me.tok, "date");
        found[s.id] = { m: me.m };
      } else if (/^\d{4}$/.test(t) && (+t === refYear || (!refYear && near && validDate(+t, 1, 1)))) {
        set(s.id, "{yyyy}", "date");
        found[s.id] = { y: +t };
      } else if (/^\d{1,2}$/.test(t) && near) {
        // Vai trò: nhãn ngay trước → vị trí sau ô ngày/tháng → trùng ngày/tháng đã biết của sự kiện. Không rõ thì bỏ qua
        const n = +t;
        const label = labelBefore(i);
        const prevTok = /^\d{1,2}$/.test(norm(usable[i - 1]?.sample)) ? bindings[usable[i - 1].id]?.t : null;
        const monthOnlyNear = [usable[i - 2], usable[i - 1], usable[i + 1], usable[i + 2]].some((x) => x && found[x.id]?.m && !found[x.id]?.d);
        let role = null;
        if (/^(ngày|day):?$/.test(label)) role = "d";
        else if (/^(tháng|month|th):?$/.test(label)) role = "m";
        else if (/^(năm|year):?$/.test(label)) role = "yy";
        else if (prevTok === "{d}" || prevTok === "{dd}") role = "m";
        else if (prevTok === "{M}" || prevTok === "{MM}") role = "yy";
        else if (days.has(n)) role = "d";
        else if (months.has(n)) role = "m";
        else if (monthOnlyNear) role = "d";
        if (role === "d" && n >= 1 && n <= 31) {
          set(s.id, zero(t) ? "{dd}" : "{d}", "date");
          found[s.id] = { d: n };
        } else if (role === "m" && n >= 1 && n <= 12) {
          set(s.id, zero(t) ? "{MM}" : "{M}", "date");
          found[s.id] = { m: n };
        } else if (role === "yy" && t.length === 2 && n === refYear % 100) {
          set(s.id, "{yy}", "date");
        }
      } else if (/^(st|nd|rd|th)$/i.test(t) && near) {
        set(s.id, `{ord:${caseStyle(t)}}`, "date");
      } else if (/^(\d{1,2})(st|nd|rd|th)$/i.test(t) && near && days.has(Number.parseInt(t, 10))) {
        const [, d, ord] = /^(\d{1,2})(st|nd|rd|th)$/i.exec(t);
        set(s.id, `${zero(d) ? "{dd}" : "{d}"}{ord:${caseStyle(ord)}}`, "date");
        found[s.id] = { d: +d };
      }
    });
  }

  // 5a. "11:00" | "AM" (AM/PM ô riêng ngay sau ô giờ) → giờ 12h + AM/PM theo giờ sự kiện ("17:30 AM" thì sai)
  usable.forEach((s, i) => {
    const ap = !kind[s.id] && /^(A\.M\.?|P\.M\.?|a\.m\.?|p\.m\.?|AM|PM|am|pm|Am|Pm|SA|CH)$/.exec(norm(s.sample))?.[1];
    const prev = usable[i - 1];
    if (!ap || !prev || !/\{H{1,2}\}/.test(bindings[prev.id]?.t ?? "")) return;
    bindings[prev.id].t = bindings[prev.id].t.replace("{HH}", "{hh}").replace("{H}", "{h}");
    const time = found[prev.id]?.time;
    if (time) found[prev.id].time = `${pad2(hour24(time.slice(0, 2), ap))}${time.slice(2)}`;
    set(s.id, apToken(ap), "date");
  });

  // 5b. Ngày tách từng ô số: "29 | 12 | 26", "20 | 27 | 09 | 13" (ô "/" "." xen giữa bỏ qua). Chỉ nhận khi năm trùng năm
  //     của thiệp và ngày/tháng hợp lệ (dãy số khác – số tài khoản, số thứ tự – không đổi)
  const isNum = (s) => s && !kind[s.id] && !agenda.has(s.id) && /^\d{1,4}$/.test(norm(s.sample));
  const isSep = (s) => s && !kind[s.id] && /^[/.\-·|]$/.test(norm(s.sample));
  for (let i = 0; i < usable.length; i++) {
    if (!isNum(usable[i]) || isNum(usable[i - 1])) continue;
    const run = [];
    for (let j = i; j < usable.length && run.length < 4; j++) {
      if (isNum(usable[j])) run.push(usable[j]);
      else if (!isSep(usable[j])) break;
    }
    const v = run.map((s) => norm(s.sample));
    const yy = String(refYear % 100).padStart(2, "0");
    const tok = (raw, short, long) => (zero(raw) || raw.length === 2 ? long : short);
    const bind = (s, t, f) => {
      set(s.id, t, "date");
      found[s.id] = f;
    };
    if (v.length >= 3 && validDate(0, +v[1], +v[0]) && (v[2] === yy || +v[2] === refYear)) {
      // ngày | tháng | năm
      bind(run[0], tok(v[0], "{d}", "{dd}"), { d: +v[0] });
      bind(run[1], tok(v[1], "{M}", "{MM}"), { m: +v[1] });
      bind(run[2], v[2].length === 4 ? "{yyyy}" : "{yy}", { y: refYear });
    } else if (v.length === 4 && `${v[0]}${v[1]}` === String(refYear) && validDate(0, +v[2], +v[3])) {
      // 20 | 27 | tháng | ngày
      bind(run[1], "{yy}", { y: refYear });
      bind(run[2], tok(v[2], "{M}", "{MM}"), { m: +v[2] });
      bind(run[3], tok(v[3], "{d}", "{dd}"), { d: +v[3] });
    } else if (v.length >= 3 && +v[0] === refYear && validDate(0, +v[1], +v[2])) {
      // năm | tháng | ngày
      bind(run[0], "{yyyy}", { y: refYear });
      bind(run[1], tok(v[1], "{M}", "{MM}"), { m: +v[1] });
      bind(run[2], tok(v[2], "{d}", "{dd}"), { d: +v[2] });
    }
  }

  // 6. Sự kiện. Cụm = các slot ngày giờ liền nhau (cách ≤ 3 slot, không qua tiêu đề sự kiện, không mâu thuẫn giá trị);
  //    giá trị cụm = năm/tháng/ngày/giờ/ngày âm trong cụm. Cụm ngay dưới tiêu đề ("Lễ Vu Quy", "Tiệc cưới"…) theo thứ tự là
  //    sự kiện 0, 1, 2 (cùng tiêu đề hoặc cùng giá trị đầy đủ = một sự kiện nhắc lại). Cụm không tiêu đề (ảnh bìa, đếm ngược,
  //    chân thiệp) theo sự kiện khớp giá trị nhiều nhất; mâu thuẫn với mọi sự kiện → sự kiện mới.
  const KEYS = ["y", "m", "d", "time", "ld", "lm"];
  const valueOf = (id) => Object.fromEntries(KEYS.filter((k) => found[id]?.[k] !== undefined).map((k) => [k, found[id][k]]));
  const compatible = (a, b) => KEYS.every((k) => a[k] === undefined || b[k] === undefined || a[k] === b[k]);
  const matches = (a, b) => KEYS.filter((k) => a[k] !== undefined && a[k] === b[k]).length;
  const isDated = (s) => kind[s.id] === "date" || kind[s.id] === "lunar" || (kind[s.id] === "name" && /\{(?!groom|bride)/.test(bindings[s.id].t));
  const clusters = [];
  let cur = null;
  usable.forEach((s, i) => {
    if (isEventHeading(s.sample) && !isDated(s)) cur = null;
    if (!isDated(s)) return;
    const value = valueOf(s.id);
    if (!cur || i - cur.last > 3 || !compatible(cur.value, value)) {
      cur = { first: i, last: i, slots: [], value: {} };
      clusters.push(cur);
    }
    cur.last = i;
    cur.slots.push(i);
    Object.assign(cur.value, value);
  });
  for (const c of clusters) {
    c.heading = null;
    for (let j = c.first; j >= Math.max(0, c.first - 6); j--) {
      if (isEventHeading(usable[j].sample)) {
        c.heading = low(usable[j].sample);
        c.headingText = norm(usable[j].sample);
        break;
      }
      if (j < c.first && isDated(usable[j])) break;
    }
  }
  const events = [];
  // Cụm "mạnh" có ngày hoặc giờ; cụm chỉ có tháng/năm/thứ/ngày âm không tự tạo sự kiện
  const strong = (v) => v.d !== undefined || v.time !== undefined;
  const complete = (v) => v.d !== undefined && v.m !== undefined && v.time !== undefined;
  const bestEvent = (c) => {
    let k = -1;
    events.forEach((ev, j) => {
      if (compatible(ev.value, c.value) && (k < 0 || matches(ev.value, c.value) > matches(events[k].value, c.value))) k = j;
    });
    return k;
  };
  for (const c of clusters.filter((x) => x.heading && strong(x.value))) {
    const same = events.findIndex((ev) => ev.headings.has(c.heading) || (complete(ev.value) && complete(c.value) && compatible(ev.value, c.value)));
    if (same >= 0) c.event = same;
    else if (events.length < 3) {
      c.event = events.length;
      events.push({ value: {}, headings: new Set() });
    } else c.event = Math.max(0, bestEvent(c));
    Object.assign(events[c.event].value, c.value);
    events[c.event].headings.add(c.heading);
    events[c.event].title ??= c.headingText;
  }
  for (const c of clusters.filter((x) => !x.heading && strong(x.value))) {
    let k = bestEvent(c);
    if (k < 0 && events.length < 3) {
      k = events.length;
      events.push({ value: { ...c.value }, headings: new Set() });
    }
    c.event = Math.max(0, k);
  }
  for (const c of clusters.filter((x) => !strong(x.value))) c.event = Math.max(0, bestEvent(c));
  const clusterAt = new Map();
  for (const c of clusters) for (const i of c.slots) clusterAt.set(i, c);
  for (const [i, c] of clusterAt) if (c.event) bindings[usable[i].id].e = c.event;
  /** Sự kiện của slot không phải ngày giờ (địa điểm): cụm gần nhất phía trước (≤ 8 slot), không có thì phía sau (≤ 4) */
  const eventOf = (i) => {
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) if (clusterAt.has(j)) return clusterAt.get(j).event;
    for (let j = i + 1; j <= Math.min(usable.length - 1, i + 4); j++) if (clusterAt.has(j)) return clusterAt.get(j).event;
    return 0;
  };

  // 7. Nơi tổ chức / địa chỉ (theo sự kiện của cụm ngày giờ gần nhất); địa chỉ ngắt hai dòng → dòng sau để trống
  usable.forEach((s, i) => {
    if (kind[s.id]) return;
    const t = norm(s.sample);
    const e = eventOf(i);
    if (looksLikeAddress(t)) {
      // Giữ nhãn "Address: " và ngoặc "(…)" của mẫu
      const sample = sampleOf.get(s.id);
      const label = ADDRESS_LABEL_RE.exec(sample)?.[1] ?? "";
      const wrapped = /^\(.*\)$/s.test(sample.slice(label.length).trim());
      // Ngay dưới nhãn "Nhà Trai"/"Nhà Gái" (mục địa điểm tổ chức): địa chỉ nhà trai/nhà gái, chưa nhập thì địa chỉ sự kiện
      const side = [usable[i - 1], usable[i - 2]]
        .map((x) => x && /^(nhà|đằng|họ) (trai|gái)$/.test(low(x.sample)) && sideLabel(low(x.sample)))
        .find(Boolean);
      const token = side ? `{${side}Place}` : "{address}";
      set(s.id, `${label}${wrapped ? `(${token})` : token}`, "place", e ? { e } : {});
      const next = usable[i + 1];
      if (/[,\-–]$/.test(t) && next && !kind[next.id] && looksLikeAddressTail(next.sample)) set(next.id, "", "place");
    } else if (VENUE_RE.test(t) && t.length <= 60) {
      const prefix = /^tại\s+/i.exec(sampleOf.get(s.id))?.[0] ?? "";
      set(s.id, `${prefix}{venue}`, "place", e ? { e } : {});
    }
  });
  // Dòng chỉ có tỉnh/thành ("Thành Phố Hải Phòng") ngay sau dòng địa chỉ → dòng tiếp của địa chỉ (để trống);
  // cạnh nơi tổ chức → địa chỉ của sự kiện
  usable.forEach((s, i) => {
    if (kind[s.id] || !looksLikeAddressTail(s.sample)) return;
    if (usable[i - 1] && kind[usable[i - 1].id] === "place" && bindings[usable[i - 1].id].t.includes("{address}")) return set(s.id, "", "place");
    const venue = [usable[i - 2], usable[i - 1], usable[i + 1], usable[i + 2]].find((x) => x && kind[x.id] === "place" && bindings[x.id].t.includes("{venue}"));
    if (venue) set(s.id, "{address}", "place", bindings[venue.id].e ? { e: bindings[venue.id].e } : {});
  });
  // Tên chủ tài khoản mừng cưới trùng tên cha/mẹ mẫu → cùng liên kết với cha/mẹ
  const parentByName = new Map();
  for (const s of usable) {
    const m = kind[s.id] === "family" && /\{((?:groom|bride)(?:Father|Mother))\}/.exec(bindings[s.id].t);
    if (m) parentByName.set(low(s.sample).replace(/^(ông|bà|bố|mẹ|cha|ba|má)\s*[:.]?\s*/i, ""), `{${m[1]}}`);
  }
  for (const s of usable) if (!kind[s.id] && parentByName.has(low(s.sample))) set(s.id, parentByName.get(low(s.sample)), "family");

  // Tên nơi tổ chức mẫu mang tên nền tảng ("Khách sạn NgocXinh Studio", "… · Trung tâm tiệc cưới NgocXinh Studio")
  // → nơi tổ chức của thiệp (không để lộ tên mẫu)
  const BRAND_VENUE = /((?:nhà hàng|trung tâm(?: tiệc cưới)?|khách sạn|sảnh)\s+)?ngocxinh studio(?:\.me)?(?:\s+(?:center|luxury)[^,·|\n]*)?/giu;
  for (const s of usable) {
    const base = bindings[s.id]?.t ?? sampleOf.get(s.id);
    if (!/ngocxinh/i.test(base) || base.includes("{venue}")) continue;
    const t = base.replace(BRAND_VENUE, "{venue}");
    if (t !== base) set(s.id, t, kind[s.id] ?? "place", bindings[s.id]?.e ? { e: bindings[s.id].e } : {});
  }

  // Tên ngân hàng mẫu của nền tảng gốc ("ZenDemo") → chữ chung, admin sửa thành ngân hàng thật ở "Chữ trên thiệp"
  for (const s of usable) if (!kind[s.id] && /^zendemo$/i.test(norm(s.sample))) set(s.id, "Ngân hàng", "manual");

  // Mỗi liên kết ghi lại loại (để admin thấy "lấy từ tên chú rể / ngày sự kiện …")
  for (const [slot, b] of Object.entries(bindings)) b.k = kind[slot];
  const summary = {};
  for (const k of Object.values(kind)) summary[k] = (summary[k] ?? 0) + 1;
  // Tên sự kiện theo tiêu đề khối trong mẫu ("Lễ Vu Quy", "Tiệc cưới") – trang sửa thiệp ghi rõ ô sự kiện nào hiện ở đâu
  const eventTitles = events.map((ev) => ev.title ?? null);
  return { bindings, summary, couple, eventTitles };
}
