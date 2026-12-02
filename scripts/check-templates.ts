// Kiểm tra hợp đồng webvl-template@1 (không cần thư viện test):  npm run check:templates
// 1. 42 mẫu qua LegacyTemplateAdapter đều hợp lệ
// 2. playful-red khớp fixture viết tay data/template-fixtures/playful-red.json
// 3. Biến CSS sinh từ schema giống hệt biến InvitationView đang đặt (đọc trực tiếp mã nguồn component)
// 4. Ca riêng: cùng phong cách, khác phong cách, thiệp có hiệu ứng, thiệp dữ liệu cũ, id mẫu không tồn tại
// 5. Validator bắt được lỗi cố ý
// 6. Thiệp thật trong prisma/dev.db (chỉ đọc) – bỏ qua nếu không có CSDL
// 7. Registry, resolver (dự phòng mẫu lạ / mẫu hỏng), thứ tự section, section tắt
// 8. Checkpoint B: cờ engine, layout gửi cho InvitationView, 6 ca hồi quy, chống lệch thứ tự renderer cũ
// Chạy với --conditions=react-server (lib/template/layout.ts là server-only) – xem package.json
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getTemplate, TEMPLATES } from "../src/lib/invitation";
import { toLegacyCssVars } from "../src/lib/template/css-vars";
import { legacyTemplateAdapter as adapter, type LegacyInvitationTemplateFields } from "../src/lib/template/legacy-adapter";
import { FALLBACK_MATCHES_LEGACY, FALLBACK_TEMPLATE_ID, templateRegistry as registry } from "../src/lib/template/registry";
import { resolveDefinition, resolveInvitationTemplate, resolveTemplate } from "../src/lib/template/resolve";
import { getLibraryTemplate, LIBRARY_TEMPLATES, toOpeningTheme } from "../src/lib/template/library/catalog";
import { LIBRARY_DESIGNS, type TemplateDefinition } from "../src/lib/template/schema";
import { getRenderableSections } from "../src/lib/template/sections";
import { shouldUseTemplateEngine, templateEngineEnabled } from "../src/lib/template/engine-flag";
import { applyTestSectionOverride, layoutFromResolution, loadTemplateLayout, toTemplateLayout } from "../src/lib/template/layout";
import { validateTemplate } from "../src/lib/template/validate";

const root = path.resolve(__dirname, "..");
let failed = 0;
let passed = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) passed++;
  else {
    failed++;
    console.error(`✗ ${name}`, detail ?? "");
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sortKeys(x)]));
  return v;
}
const legacy = (over: Partial<LegacyInvitationTemplateFields>): LegacyInvitationTemplateFields => ({
  template: "playful-red",
  accent: null,
  effects: "{}",
  particles: true,
  rsvpEnabled: true,
  wishesEnabled: true,
  ...over,
});

/* 1. 42 mẫu hợp lệ */
const all = adapter.listTemplates();
check("có đủ mẫu như TEMPLATES", all.length === TEMPLATES.length, all.length);
check("id không trùng", new Set(all.map((t) => t.id)).size === all.length);
for (const t of all) {
  const issues = validateTemplate(t);
  check(`mẫu ${t.id} hợp lệ`, issues.length === 0, issues);
}

/* 2. Fixture playful-red */
const fixture = JSON.parse(readFileSync(path.join(root, "data/template-fixtures/playful-red.json"), "utf8"));
delete fixture.$comment;
check("playful-red khớp fixture", same(adapter.fromTemplateId("playful-red"), fixture), {
  adapter: adapter.fromTemplateId("playful-red"),
});

/* 3. Đối chiếu với mã nguồn InvitationView: lấy đúng các dòng "--inv-x": <biểu thức> */
const viewSrc = readFileSync(path.join(root, "src/components/invitation/invitation-view.tsx"), "utf8");
const mapping = [...viewSrc.matchAll(/"(--inv-[a-z0-9-]+)":\s*([^,\n]+),/g)].map(([, v, expr]) => [v, expr.trim()] as const);
check("đọc được ánh xạ --inv-* trong InvitationView", mapping.length >= 10, mapping);
function rendererVars(templateId: string, accent: string | null) {
  const theme = getTemplate(templateId);
  const data = { accent };
  const evalExpr = (expr: string): string => {
    const m = expr.match(/^data\.accent \?\? theme\.(\w+)$/);
    if (m) return data.accent ?? String(theme[m[1] as keyof typeof theme]);
    const w = expr.match(/^theme\.wash\[(\d)\]$/);
    if (w) return theme.wash[Number(w[1])];
    const t = expr.match(/^theme\.(\w+)$/);
    if (t) return String(theme[t[1] as keyof typeof theme]);
    throw new Error(`Biểu thức chưa hỗ trợ trong kiểm tra: ${expr}`);
  };
  return Object.fromEntries(mapping.map(([v, expr]) => [v, evalExpr(expr)]));
}
for (const t of TEMPLATES) {
  check(`CSS ${t.id} giống renderer`, same(toLegacyCssVars(adapter.fromTemplateId(t.id).theme), rendererVars(t.id, null)));
  const inv = adapter.fromInvitation(legacy({ template: t.id, accent: "#123456" }));
  check(`CSS ${t.id} + màu nhấn riêng giống renderer`, same(toLegacyCssVars(inv.theme), rendererVars(t.id, "#123456")));
}

/* 4. Ca riêng */
const sakura = adapter.fromTemplateId("watercolor-sakura");
const sage = adapter.fromTemplateId("watercolor-sage");
check("cùng phong cách: chung family + section", sakura.family === sage.family && same(sakura.sections, sage.sections));
check("cùng phong cách: khác màu và hoa", sakura.theme.colors.primary !== sage.theme.colors.primary && sakura.theme.ornament.config.flower === "sakura" && sage.theme.ornament.config.flower === "leaf");

const noir = adapter.fromTemplateId("cinema-noir");
check("khác phong cách: cinema-noir có mono", noir.family === "cinema" && noir.settings.familyOptions.mono === true);
check("khác phong cách: playful-red không có mono", adapter.fromTemplateId("playful-red").settings.familyOptions.mono === undefined);

const withFx = adapter.fromInvitation(
  legacy({ effects: JSON.stringify({ opening: "curtain", particle: "snow", hero: "slideshow", names: "letters" }), accent: "#AA3344", rsvpEnabled: false }),
);
check("thiệp có hiệu ứng: đọc đủ 4 hiệu ứng", same(withFx.effects.opening, { style: "curtain" }) && withFx.effects.particles.style === "snow" && same(withFx.effects.hero, { photo: "slideshow", names: "letters" }));
check("thiệp có hiệu ứng: màu nhấn riêng chỉ đổi primary", withFx.theme.colors.primary === "#aa3344" && withFx.theme.colors.secondary === "#c63a3a" && withFx.theme.colors.accent === "#c63a3a");
check("thiệp tắt RSVP → section rsvp tắt", withFx.sections.find((s) => s.type === "rsvp")?.enabled === false);
check("thiệp có hiệu ứng vẫn hợp lệ", validateTemplate(withFx).length === 0, validateTemplate(withFx));

const old = adapter.fromInvitation(legacy({ effects: "{}", particles: false }));
check("dữ liệu cũ: particles=false + effects rỗng → hạt rơi tắt", old.effects.particles.style === "none");
check("dữ liệu cũ: các hiệu ứng khác về mặc định", old.effects.opening.style === "envelope" && old.effects.hero.photo === "kenburns");
const broken = adapter.fromInvitation(legacy({ effects: "{không phải json", particles: true }));
check("dữ liệu cũ: JSON hỏng → mặc định", broken.effects.particles.style === "auto" && broken.effects.opening.style === "envelope");
const partial = adapter.fromInvitation(legacy({ effects: JSON.stringify({ opening: "gate", particle: "laser" }), particles: false }));
check("dữ liệu cũ: giá trị lạ bị thay bằng dự phòng", partial.effects.opening.style === "gate" && partial.effects.particles.style === "none");
check("id mẫu không tồn tại → minimal (như getTemplate)", adapter.fromInvitation(legacy({ template: "khong-co" })).id === "minimal");
check("màu nhấn sai định dạng bị bỏ qua", adapter.fromInvitation(legacy({ accent: "red" })).theme.colors.primary === "#c63a3a");

/* 5. Validator bắt lỗi */
const bad = (mutate: (d: TemplateDefinition) => void) => {
  const d = structuredClone(adapter.fromTemplateId("playful-red"));
  mutate(d);
  return validateTemplate(d);
};
check("bắt: trùng thứ tự", bad((d) => (d.sections[2].order = d.sections[1].order)).some((i) => i.message.includes("trùng thứ tự")));
check("bắt: hero không đứng đầu", bad((d) => (d.sections[0].order = 99)).some((i) => i.path === "sections.hero"));
check("bắt: tắt hero", bad((d) => (d.sections[0].enabled = false)).some((i) => i.message.includes("không được tắt")));
check("bắt: màu sai", bad((d) => (d.theme.colors.primary = "đỏ")).some((i) => i.path === "theme.colors.primary"));
check("bắt: family không tồn tại", bad((d) => ((d as { family: string }).family = "galaxy")).some((i) => i.path === "family"));
check("bắt: font chưa nạp", bad((d) => (d.theme.fonts.heading = "comic-sans")).some((i) => i.path === "theme.fonts.heading"));
check("bắt: loại section lạ", bad((d) => ((d.sections[1] as { type: string }).type = "video")).some((i) => i.path === "sections[1].type"));
check("bắt: enabled không phải boolean", bad((d) => ((d.sections[1] as { enabled: unknown }).enabled = "yes")).some((i) => i.path === "sections[1].enabled"));
check("bắt: sai version", bad((d) => ((d as { version: string }).version = "webvl-template@2")).some((i) => i.path === "version"));

/* 7. Registry + resolver + section */
const warnings: unknown[] = [];
const realWarn = console.warn;
console.warn = (...args: unknown[]) => warnings.push(args); // log dự phòng là chủ ý – gom lại để kiểm

check("registry: đủ mẫu, đúng thứ tự TEMPLATES", same(registry.listTemplates().map((d) => d.id), TEMPLATES.map((t) => t.id)));
check("registry: hasTemplate", registry.hasTemplate("playful-red") && !registry.hasTemplate("khong-co"));
check("registry: getTemplateFamily", registry.getTemplateFamily("playful-red") === "playful" && registry.getTemplateFamily("khong-co") === undefined);
check("registry: getTemplateTheme = adapter", same(registry.getTemplateTheme("lantern-red"), adapter.fromTemplateId("lantern-red").theme));
check("registry: mẫu id lạ → undefined (không tự dự phòng)", registry.getTemplate("khong-co") === undefined);
check("registry: định nghĩa bị đóng băng", Object.isFrozen(registry.getTemplate("playful-red")!.theme.colors));
check("registry: lọc published", registry.listTemplates({ status: "published" }).length === TEMPLATES.length && registry.listTemplates({ status: "draft" }).length === 0);
check("registry: mẫu dự phòng trùng getTemplate()", FALLBACK_MATCHES_LEGACY && getTemplate("khong-co").id === FALLBACK_TEMPLATE_ID);
const reg = registry.toRegistry();
check("registry: toRegistry đủ mục, sinh từ định nghĩa", reg.templates.length === TEMPLATES.length && reg.templates.every((e) => e.version === "webvl-template@1" && e.sections[0] === "hero" && e.sections.at(-1) === "footer"));
check("registry: preview playful-red", same(reg.templates.find((e) => e.id === "playful-red")?.preview, { background: "#fff6f4", primary: "#c63a3a", secondary: "#c63a3a" }));

const ok = resolveTemplate("playful-red");
check("resolve: mẫu có sẵn → không dự phòng", !ok.usedFallback && ok.template.id === "playful-red" && same(ok.template, fixture));
check("resolve: trả bản sao, sửa không ảnh hưởng registry", (() => {
  ok.template.theme.colors.primary = "#000000";
  return registry.getTemplate("playful-red")!.theme.colors.primary === "#c63a3a";
})());
for (const id of ["khong-co", "", "../../etc/passwd", "PLAYFUL-RED"]) {
  const r = resolveTemplate(id);
  check(`resolve: id "${id}" → dự phòng minimal`, r.usedFallback && r.reason === "unknown-template" && r.template.id === FALLBACK_TEMPLATE_ID);
}
const corrupted = structuredClone(adapter.fromTemplateId("playful-red"));
corrupted.theme.colors.primary = "javascript:alert(1)";
const rc = resolveDefinition("playful-red", corrupted);
check("resolve: mẫu hỏng → dự phòng, có lỗi kèm đường dẫn", rc.usedFallback && rc.reason === "invalid-template" && rc.template.id === FALLBACK_TEMPLATE_ID && rc.issues.some((i) => i.path === "theme.colors.primary"));
const ri = resolveInvitationTemplate(legacy({ template: "khong-co", accent: "#123456" }));
check("resolve thiệp: mẫu lạ → minimal, được đánh dấu dự phòng", ri.usedFallback && ri.template.id === "minimal");
const rv = resolveInvitationTemplate(legacy({ effects: JSON.stringify({ opening: "book" }), wishesEnabled: false }));
check("resolve thiệp: hợp lệ → giữ cấu hình riêng", !rv.usedFallback && rv.template.effects.opening.style === "book" && rv.template.sections.find((s) => s.type === "wishes")?.enabled === false);
check("resolve: có log khi dự phòng (không kèm dữ liệu thiệp)", warnings.length >= 6 && warnings.every((w) => !JSON.stringify(w).includes("#123456")));

const base = structuredClone(adapter.fromTemplateId("playful-red"));
check("section: mặc định đúng thứ tự InvitationView", same(getRenderableSections(base).map((s) => s.type), ["hero", "invitation", "events", "album", "rsvp", "wishes", "footer"]));
const reordered = structuredClone(base);
reordered.sections.find((s) => s.type === "album")!.order = 25; // album lên trước events
reordered.sections.reverse(); // thứ tự trong mảng không quan trọng
check("section: sắp theo order, không theo vị trí trong mảng", same(getRenderableSections(reordered).map((s) => s.type), ["hero", "invitation", "album", "events", "rsvp", "wishes", "footer"]));
check("section: thứ tự mới vẫn hợp lệ", validateTemplate(reordered).length === 0, validateTemplate(reordered));
const disabled = structuredClone(base);
for (const s of disabled.sections) if (["rsvp", "wishes", "album"].includes(s.type)) s.enabled = false;
check("section: tắt rsvp / wishes / album → không có trong danh sách vẽ", same(getRenderableSections(disabled).map((s) => s.type), ["hero", "invitation", "events", "footer"]));
const unknown = structuredClone(base);
(unknown.sections as { type: string; id: string; enabled: boolean; order: number }[]).push({ id: "video", type: "video", enabled: true, order: 65 } as never);
check("section: loại lạ bị bỏ qua thay vì làm sập", getRenderableSections(unknown).every((s) => s.type !== ("video" as string)));
check("section: chỉ vẽ loại được hỗ trợ (story/bank chưa có giao diện)", (() => {
  const withStory = structuredClone(base);
  withStory.sections.push({ id: "story", type: "story", enabled: true, order: 35, config: { eyebrow: "", title: "", layout: "timeline", hideWhenEmpty: true }, style: {} });
  return validateTemplate(withStory).length === 0 && getRenderableSections(withStory, ["hero", "invitation", "events", "album", "rsvp", "wishes", "footer"]).every((s) => s.type !== "story");
})());
console.warn = realWarn;

/* 8. Checkpoint B – tích hợp InvitationView (cờ, layout, thứ tự, bật/tắt) */
const env = process.env as Record<string, string | undefined>;
const savedEnv = { flag: env.WEBVL_TEMPLATE_ENGINE, node: env.NODE_ENV };
const withEnv = <T>(flag: string | undefined, nodeEnv: string | undefined, fn: () => T): T => {
  env.WEBVL_TEMPLATE_ENGINE = flag;
  env.NODE_ENV = nodeEnv;
  if (flag === undefined) delete env.WEBVL_TEMPLATE_ENGINE;
  try {
    return fn();
  } finally {
    env.WEBVL_TEMPLATE_ENGINE = savedEnv.flag;
    if (savedEnv.flag === undefined) delete env.WEBVL_TEMPLATE_ENGINE;
    env.NODE_ENV = savedEnv.node;
  }
};
const engineOn = withEnv("on", "production", () => loadTemplateLayout(legacy({})));
check("B1: playful-red + engine ON → có layout, family playful", engineOn?.templateId === "playful-red" && engineOn.family === "playful");
check("B1: layout màu = biến renderer cũ", same(engineOn?.cssVars, rendererVars("playful-red", null)));
check("B1: layout giữ nguyên tiêu đề hiện tại", same(engineOn?.sections.find((s) => s.type === "album")?.heading, { eyebrow: "Album", title: "Khoảnh khắc của chúng mình" }) && engineOn?.sections.at(-1)?.thanks === "Cảm ơn bạn!");
check("B2: engine OFF → renderer cũ", withEnv("off", "development", () => loadTemplateLayout(legacy({}))) === undefined);
check("B2: production mặc định tắt", withEnv(undefined, "production", () => !templateEngineEnabled() && loadTemplateLayout(legacy({})) === undefined));
check("B2: development mặc định bật", withEnv(undefined, "development", () => templateEngineEnabled() && shouldUseTemplateEngine("playful-red")));
check("B3: mẫu khác → renderer cũ", withEnv("on", "production", () => TEMPLATES.filter((t) => t.id !== "playful-red").every((t) => loadTemplateLayout(legacy({ template: t.id })) === undefined)));
const typesOf = (l: ReturnType<typeof loadTemplateLayout>) => l?.sections.map((s) => s.type);
check("B4: rsvpEnabled=false → không có rsvp", same(typesOf(withEnv("on", "production", () => loadTemplateLayout(legacy({ rsvpEnabled: false })))), ["hero", "invitation", "events", "album", "wishes", "footer"]));
check("B5: wishesEnabled=false → không có wishes", same(typesOf(withEnv("on", "production", () => loadTemplateLayout(legacy({ wishesEnabled: false })))), ["hero", "invitation", "events", "album", "rsvp", "footer"]));
const swapped = structuredClone(adapter.fromTemplateId("playful-red"));
for (const s of swapped.sections) {
  if (s.type === "events") s.order = 20;
  if (s.type === "invitation") s.order = 30;
}
check("B6: đổi order trong fixture → layout theo order mới", same(toTemplateLayout(swapped).sections.map((s) => s.type), ["hero", "events", "invitation", "album", "rsvp", "wishes", "footer"]));
const viewSource = readFileSync(path.join(root, "src/components/invitation/invitation-view.tsx"), "utf8");
const legacyOrder = [...(viewSource.match(/const LEGACY_SECTION_ORDER[\s\S]*?\];/)?.[0] ?? "").matchAll(/type: "(\w+)"/g)].map((m) => m[1]);
check("B: thứ tự renderer cũ (InvitationView) = DEFAULT_SECTIONS", same(legacyOrder, adapter.fromTemplateId("minimal").sections.sort((a, b) => a.order - b.order).map((s) => s.type)), legacyOrder);
check("B: InvitationView chỉ import type từ lib/template", !/import\s+\{[^}]*\}\s+from\s+"@\/lib\/template/.test(viewSource) && /import type \{[^}]*\} from "@\/lib\/template\/layout"/.test(viewSource));
check("B: layout không gửi dữ liệu thô xuống client (chỉ màu hex, chữ, id)", (() => {
  const l = engineOn!;
  return Object.values(l.cssVars).every((v) => /^#[0-9a-f]{3,8}$/i.test(v)) && !JSON.stringify(l).includes("<");
})());

/* 9. Checkpoint C – hook ghi đè section chỉ để kiểm thử, và "resolver lỗi → renderer cũ" */
const pr = adapter.fromTemplateId("playful-red");
check("C: không đặt biến → hook không làm gì", applyTestSectionOverride(pr, undefined) === pr);
const ov = applyTestSectionOverride(pr, "album:20,events:30,invitation:40,wishes:50,rsvp:60");
check("C: hook đổi thứ tự", same(toTemplateLayout(ov).sections.map((s) => s.type), ["hero", "album", "events", "invitation", "wishes", "rsvp", "footer"]));
const ovOff = applyTestSectionOverride(pr, "events:20,invitation:30,!album,!wishes");
check("C: hook tắt + đổi thứ tự", same(toTemplateLayout(ovOff).sections.map((s) => s.type), ["hero", "events", "invitation", "rsvp", "footer"]));
const warnBefore = warnings.length;
console.warn = (...a: unknown[]) => warnings.push(a);
check("C: hook không hợp lệ (tắt hero / hero không đầu) → bỏ qua", applyTestSectionOverride(pr, "!hero") === pr && applyTestSectionOverride(pr, "hero:99") === pr);
console.warn = realWarn;
check("C: hook không hợp lệ có ghi log", warnings.length > warnBefore);
const brokenResolve = resolveDefinition("playful-red", Object.assign(structuredClone(pr), { version: "x" }) as TemplateDefinition);
check("C: resolver lỗi → layout undefined (giữ renderer cũ của chính mẫu, không đổi sang minimal)", brokenResolve.usedFallback && brokenResolve.template.id === "minimal" && layoutFromResolution(brokenResolve) === undefined);
check("C: resolver ổn → có layout", layoutFromResolution(resolveTemplate("playful-red"))?.templateId === "playful-red");

/* 10. Thư viện mẫu mới (song song thư viện cũ) */
const lum = (h: string) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
check("thư viện mới: đủ 5 mẫu, mỗi thiết kế một mẫu", LIBRARY_TEMPLATES.length === 5 && same([...LIBRARY_TEMPLATES.map((t) => t.metadata.design)].sort(), [...LIBRARY_DESIGNS].sort()));
check("thư viện mới: id không trùng mẫu cũ", LIBRARY_TEMPLATES.every((t) => !TEMPLATES.some((o) => o.id === t.id)));
check("thư viện mới: không lọt vào registry / TEMPLATES cũ", LIBRARY_TEMPLATES.every((t) => !registry.hasTemplate(t.id)) && registry.listTemplates().length === TEMPLATES.length);
for (const t of LIBRARY_TEMPLATES) {
  check(`thư viện mới ${t.id}: hợp lệ`, validateTemplate(t).length === 0, validateTemplate(t));
  check(`thư viện mới ${t.id}: trạng thái draft (chưa chọn được cho thiệp)`, t.status === "draft");
  const o = toOpeningTheme(t);
  const viaTheme = { "--inv-bg": o.bg, "--inv-surface": o.surface, "--inv-ink": o.ink, "--inv-muted": o.muted, "--inv-accent": o.accent, "--inv-deep": o.deep, "--inv-on-deep": o.onDeep, "--inv-gold": o.gold, "--inv-wash1": o.wash[0], "--inv-wash2": o.wash[1] };
  check(`thư viện mới ${t.id}: biến --inv-* qua vỏ = toLegacyCssVars`, same(viaTheme, toLegacyCssVars(t.theme)));
  const c = t.theme.colors;
  check(`thư viện mới ${t.id}: tương phản chữ ≥ 4.5`, contrast(c.text, c.background) >= 4.5 && contrast(c.muted, c.background) >= 4.5 && contrast(c.primary, c.background) >= 4.5 && contrast(c.onSecondary, c.secondary) >= 4.5, {
    text: contrast(c.text, c.background).toFixed(1),
    muted: contrast(c.muted, c.background).toFixed(1),
    primary: contrast(c.primary, c.background).toFixed(1),
  });
}
check("thư viện mới: getLibraryTemplate trả bản sao", (() => {
  const a = getLibraryTemplate("atelier")!;
  a.theme.colors.primary = "#000000";
  return getLibraryTemplate("atelier")!.theme.colors.primary === "#7e5833";
})());
check("thư viện mới: id lạ → undefined", getLibraryTemplate("khong-co") === undefined && getLibraryTemplate("playful-red") === undefined);
check("validator: thiết kế lạ bị từ chối", bad((d) => (d.metadata.design = "galaxy" as never)).some((i) => i.path === "metadata.design"));
check("validator: mẫu cũ không có design vẫn hợp lệ", adapter.listTemplates().every((d) => d.metadata.design === undefined && validateTemplate(d).length === 0));

/* 6. Thiệp thật trong CSDL (chỉ đọc) */
(async () => {
  const dbFile = path.join(root, "prisma/dev.db");
  if (existsSync(dbFile)) {
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient({ datasources: { db: { url: `file:${dbFile}` } } });
    const rows = await db.invitation.findMany({
      select: { slug: true, template: true, accent: true, effects: true, particles: true, rsvpEnabled: true, wishesEnabled: true },
    });
    await db.$disconnect();
    for (const r of rows) {
      const def = adapter.fromInvitation(r);
      check(`thiệp thật ${r.slug} hợp lệ`, validateTemplate(def).length === 0, validateTemplate(def));
      check(`thiệp thật ${r.slug} giữ đúng id mẫu`, def.id === getTemplate(r.template).id);
    }
    console.log(`CSDL: kiểm tra ${rows.length} thiệp thật`);
  }
  console.log(`${failed ? "✗" : "✓"} ${passed} đạt, ${failed} lỗi`);
  process.exit(failed ? 1 : 0);
})();
